import type {
  IntegrationDefinition,
  IntegrationFailure,
  IntegrationTestRequest,
} from "@varanda/contract";
import { beforeEach, expect, test } from "vitest";
import { RefusedError } from "../errors.ts";
import { defaultSettings } from "../settings/settings.ts";
import { createIntegrations } from "./integrations.ts";
import type { IntegratedService, IntegrationTarget, LogInRequest, Question } from "./ports.ts";

const definition: IntegrationDefinition = {
  integrationFormat: 1,
  origin: "builtin",
  name: "Blocker",
  key: { kind: "session", login: "pi-hole" },
  extraFields: [],
  routes: [{ name: "summary", path: "/summary" }],
  figures: [{ id: "blocked", description: "Blocked", expression: "blocked", unit: "number" }],
};
const proxy: IntegrationDefinition = {
  ...definition,
  key: { kind: "session", login: "nginx-proxy-manager" },
};

/** A program with one password, which gives a new token to each login. */
let program: {
  password: string;
  openTokens: Set<string | null>;
  /** Instead of an answer, also to a token that is open. */
  failure: IntegrationFailure | null;
  loginFailure: IntegrationFailure | null;
};
let seconds: number;
let service: IntegratedService | undefined;
let logins: LogInRequest[];
let questions: Question[];
/** Lets a test hold a login back. */
let beforeLogin: Promise<void>;
let integrations: ReturnType<typeof createIntegrations>;

beforeEach(() => {
  seconds = 0;
  program = { password: "right", openTokens: new Set(), failure: null, loginFailure: null };
  logins = [];
  beforeLogin = Promise.resolve();
  questions = [];
  service = {
    target: {
      integrationId: "blocker",
      definition,
      address: "http://nas:8080",
      acceptsInvalidCertificate: true,
      key: null,
      credentials: { password: "right" },
      extraFields: {},
    },
    hiddenFigures: [],
    hidesList: false,
  };
  integrations = createIntegrations({
    integrationStore: {
      findService: async (id) => (id === "blocker" ? structuredClone(service) : undefined),
      list: async () => [],
      findDefinition: async (id) =>
        ({ blocker: definition, proxy })[id as "blocker"] as IntegrationDefinition | undefined,
    },
    settingsStore: { read: async () => defaultSettings },
    async logIn(request) {
      logins.push(request);
      const token = `token ${logins.length}`;
      await beforeLogin;
      if (program.loginFailure) return { isSuccessful: false, reason: program.loginFailure };
      if (request.credentials.password !== program.password)
        return { isSuccessful: false, reason: "wrong-key" };
      program.openTokens.add(token);
      return { isSuccessful: true, token };
    },
    async logOut({ token }) {
      program.openTokens.delete(token);
    },
    async fetchAnswers(question) {
      questions.push(question);
      const { key } = question;
      if (program.failure) return { isSuccessful: false, reason: program.failure };
      if (key.kind !== "session" || !program.openTokens.has(key.token))
        return { isSuccessful: false, reason: "wrong-key" };
      return { isSuccessful: true, answers: { summary: "{}" } };
    },
    readAnswers: async () => ({
      isSuccessful: true,
      figures: [{ id: "blocked", description: "Blocked", unit: "number", value: 7 }],
      list: null,
    }),
    clock: () => new Date(Date.parse("2030-01-01T00:00:00Z") + seconds * 1000),
  });
});

async function failureAt(second: number) {
  seconds = second;
  const { failure, figures } = await integrations.getReport("blocker");
  if (failure === null) expect(figures[0]?.value).toBe(7);
  return failure;
}

const change = (changes: Partial<IntegrationTarget>) => {
  if (service) service = { ...service, target: { ...service.target, ...changes } };
};

type TestChanges = Partial<Omit<IntegrationTestRequest, "integration">> & {
  integration?: Partial<IntegrationTestRequest["integration"]>;
};
const testWith = ({ integration, ...changes }: TestChanges = {}) =>
  integrations.test({
    id: "blocker",
    url: "http://nas:8080",
    checkAddress: null,
    acceptsInvalidCertificate: true,
    ...changes,
    integration: {
      integrationId: "blocker",
      key: { kind: "none" },
      credentials: { password: { kind: "stored" } },
      extraFields: {},
      ...integration,
    },
  });
const typed = (text: string) => ({ kind: "typed" as const, text });

test("logs in once and asks with the token it got, for as long as that works", async () => {
  for (const second of [0, 30, 60, 5000]) expect(await failureAt(second)).toBeNull();

  expect(logins).toEqual([
    {
      login: "pi-hole",
      address: "http://nas:8080",
      acceptsInvalidCertificate: true,
      credentials: { password: "right" },
    },
  ]);
  expect(questions).toHaveLength(4);
  for (const { key } of questions)
    expect(key).toEqual({ kind: "session", login: "pi-hole", token: "token 1" });
  expect(JSON.stringify(questions)).not.toContain("right");
});

test("everyone looking at the same time shares one login", async () => {
  expect(await Promise.all([failureAt(0), failureAt(0), failureAt(0)])).toEqual([null, null, null]);
  expect(logins).toHaveLength(1);
});

test("a token that ended is replaced at once, and nobody notices", async () => {
  await failureAt(0);
  program.openTokens.clear();

  expect(await failureAt(30)).toBeNull();
  expect(await failureAt(60)).toBeNull();
  expect(logins).toHaveLength(2);
});

test("a refused password is not tried again by itself", async () => {
  program.password = "other";
  for (const second of [0, 30, 60, 100_000]) expect(await failureAt(second)).toBe("wrong-key");
  expect(logins).toHaveLength(1);
  expect(questions).toEqual([]);
});

test("a password that changed there is refused once, and the token before it once", async () => {
  await failureAt(0);
  program.password = "other";
  program.openTokens.clear();
  for (const second of [30, 60, 90]) expect(await failureAt(second)).toBe("wrong-key");
  expect(logins).toHaveLength(2);
  expect(questions).toHaveLength(2);
});

test("a new token that is refused as well is given back, and is the last one", async () => {
  await failureAt(0);
  program.failure = "wrong-key";
  program.openTokens.clear();
  for (const second of [30, 60, 90]) expect(await failureAt(second)).toBe("wrong-key");
  expect(logins).toHaveLength(2);
  expect(program.openTokens.size).toBe(0);
});

test.each<[string, Partial<IntegrationTarget>]>([
  ["the password", { credentials: { password: "right" } }],
  ["the address", { address: "http://other:8080" }],
])("logs in again once %s changes", async (_what, changes) => {
  change({ credentials: { password: "wrong" } });
  expect(await failureAt(0)).toBe("wrong-key");
  program.password = changes.credentials ? "right" : "wrong";
  change(changes);
  expect(await failureAt(1)).toBeNull();
  expect(logins).toHaveLength(2);
});

test.each<IntegrationFailure>(["unreachable", "busy", "route-refused", "answer-too-large"])(
  "the token outlives an answer that is %s, so that no session is left open",
  async (failure) => {
    await failureAt(0);
    program.failure = failure;
    expect(await failureAt(30)).toBe(failure);
    program.failure = null;
    expect(await failureAt(60)).toBeNull();
    expect(logins).toHaveLength(1);
  },
);

test("a login that could not be answered is tried again", async () => {
  for (const [index, failure] of (["unreachable", "busy"] as const).entries()) {
    program.loginFailure = failure;
    expect(await failureAt(index * 30)).toBe(failure);
  }
  program.loginFailure = null;
  expect(await failureAt(60)).toBeNull();
  expect(logins).toHaveLength(3);
});

test("a login without everything it asks for is not tried", async () => {
  change({ credentials: {} });
  expect(await failureAt(0)).toBe("missing-key");
  // One password is enough for one login, and not for the other.
  change({ definition: proxy, credentials: { password: "right" } });
  expect(await failureAt(1)).toBe("missing-key");
  expect(logins).toEqual([]);
  change({ credentials: { email: "me@example.test", password: "right" } });
  expect(await failureAt(2)).toBeNull();
});

test("only what the login asks for is sent", async () => {
  change({ key: "old-key", credentials: { email: "me@example.test", password: "right" } });
  await failureAt(0);
  expect(logins[0]?.credentials).toEqual({ password: "right" });
});

test("the session of a login that is no longer used is ended", async () => {
  await failureAt(0);
  change({ address: "http://other:8080" });
  await failureAt(1);
  expect([...program.openTokens]).toEqual(["token 2"]);

  service = undefined;
  await expect(integrations.getReport("blocker")).rejects.toEqual(new RefusedError("not-found"));
  await expect.poll(() => program.openTokens.size).toBe(0);
});

test("a change during a login ends the session it still opens", async () => {
  let letIn = () => {};
  beforeLogin = new Promise((resolve) => {
    letIn = resolve;
  });
  const before = failureAt(0);
  await expect.poll(() => logins.length).toBe(1);
  beforeLogin = Promise.resolve();
  change({ address: "http://other:8080" });
  expect(await failureAt(0)).toBeNull();
  expect([...program.openTokens]).toEqual(["token 2"]);
  letIn();
  expect(await before).toBeNull();
  await expect.poll(() => [...program.openTokens]).toEqual(["token 2"]);
});

test("a test logs in by itself and ends that session, whatever was saved", async () => {
  await failureAt(0);
  expect(await testWith()).toMatchObject({ isSuccessful: true });
  expect(
    await testWith({ id: "new", integration: { credentials: { password: typed("right") } } }),
  ).toMatchObject({ isSuccessful: true });
  expect(await testWith({ integration: { credentials: { password: typed("wrong") } } })).toEqual({
    isSuccessful: false,
    reason: "wrong-key",
  });
  expect(logins).toHaveLength(4);
  await expect.poll(() => [...program.openTokens]).toEqual(["token 1"]);

  // What is saved still works with its own token.
  expect(await failureAt(100)).toBeNull();
  expect(logins).toHaveLength(4);
});

test("a test of what is saved ends the pause, unless the login is refused again", async () => {
  program.password = "other";
  await failureAt(0);
  await testWith();
  expect(await failureAt(100)).toBe("wrong-key");
  expect(logins).toHaveLength(2);

  program.password = "right";
  await testWith();
  expect(await failureAt(101)).toBeNull();
  expect(await failureAt(200)).toBeNull();
  expect(logins).toHaveLength(4);
});

test("a stored credential only goes where it was given for, beside one that is typed", async () => {
  change({
    integrationId: "proxy",
    definition: proxy,
    credentials: { email: "me@example.test", password: "right" },
  });
  const credentials = { email: typed("other@example.test"), password: { kind: "stored" as const } };
  const integration = { integrationId: "proxy", credentials };
  expect(await testWith({ integration })).toMatchObject({ isSuccessful: true });
  expect(logins[0]?.credentials).toEqual({ email: "other@example.test", password: "right" });

  for (const changes of [
    { integration, url: "http://evil.test:8080" },
    { integration, id: "other" },
    { integration: { credentials: { password: { kind: "stored" as const } } } },
  ])
    await expect(testWith(changes)).rejects.toEqual(new RefusedError("invalid-request"));
  expect(logins).toHaveLength(1);
});

test("a test without everything the login asks for says so without trying", async () => {
  change({ credentials: {} });
  for (const kind of ["none", "missing", "stored"] as const)
    expect(await testWith({ integration: { credentials: { password: { kind } } } })).toEqual({
      isSuccessful: false,
      reason: "missing-key",
    });
  expect(await testWith({ integration: { credentials: {} } })).toMatchObject({
    reason: "missing-key",
  });
  expect(logins).toEqual([]);
});
