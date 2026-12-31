import {
  type IntegrationDefinition,
  type IntegrationFailure,
  type IntegrationTest,
  type IntegrationTestRequest,
  integrationReportSchema,
} from "@varanda/contract";
import { beforeEach, expect, test } from "vitest";
import { RefusedError } from "../errors.ts";
import { defaultSettings } from "../settings/settings.ts";
import { createIntegrations } from "./integrations.ts";
import type { FetchResult, IntegratedService, IntegrationTarget, Question } from "./ports.ts";

const definition: IntegrationDefinition = {
  integrationFormat: 1,
  origin: "builtin",
  name: "Films",
  key: { kind: "header", name: "X-Api-Key", pattern: "{key}" },
  extraFields: [{ name: "library", label: "Library", default: "main" }],
  routes: [{ name: "films", path: "/films/{library}" }],
  figures: [
    { id: "films", description: "Films", expression: "films", unit: "number" },
    { id: "state", description: "State", expression: "state", unit: "text" },
  ],
  list: { rows: "rows", title: "name" },
};

const resultsWith = (films: number) => ({
  isSuccessful: true as const,
  figures: [
    { id: "films", description: "Films", unit: "number" as const, value: films },
    { id: "state", description: "State", unit: "text" as const, value: "Idle" },
  ],
  list: { rows: [{ title: "Andor", detail: null, progressPercent: null }], remainingCount: 0 },
});
const nothing = [
  { id: "films", description: "Films", unit: "number", value: null },
  { id: "state", description: "State", unit: "text", value: null },
];

let seconds: number;
let intervalInSeconds: number;
let service: IntegratedService | undefined;
let definitions: Record<string, IntegrationDefinition>;
let questions: Question[];
let fetchFailure: IntegrationFailure | null;
let readFailure: IntegrationFailure | null;
let integrations: ReturnType<typeof createIntegrations>;

beforeEach(() => {
  seconds = 0;
  intervalInSeconds = 30;
  definitions = { films: definition };
  service = {
    target: {
      integrationId: "films",
      definition,
      address: "http://nas:8989/films",
      acceptsInvalidCertificate: false,
      key: "stored-key",
      credentials: {},
      extraFields: {},
    },
    hiddenFigures: [],
    hidesList: false,
  };
  questions = [];
  fetchFailure = null;
  readFailure = null;
  integrations = createIntegrations({
    integrationStore: {
      // A copy, as when it is read from a database.
      findService: async (id) => (id === "films" ? structuredClone(service) : undefined),
      list: async () => [],
      findDefinition: async (id) => structuredClone(definitions[id]),
    },
    settingsStore: {
      read: async () => ({ ...defaultSettings, integrationIntervalInSeconds: intervalInSeconds }),
    },
    fetchAnswers: async (question): Promise<FetchResult> => {
      questions.push(question);
      return fetchFailure
        ? { isSuccessful: false, reason: fetchFailure }
        : { isSuccessful: true, answers: { films: String(questions.length) } };
    },
    readAnswers: async ({ films }, expressions): Promise<IntegrationTest> => {
      expect(expressions).toEqual({ figures: definition.figures, list: definition.list });
      return readFailure
        ? { isSuccessful: false, reason: readFailure }
        : resultsWith(Number(films));
    },
    logIn: async () => ({ isSuccessful: false, reason: "unreachable" }),
    logOut: async () => {},
    clock: () => new Date(Date.parse("2030-01-01T00:00:00Z") + seconds * 1000),
  });
});

async function reportAt(second: number) {
  seconds = second;
  const report = await integrations.getReport("films");
  expect(integrationReportSchema.parse(report)).toEqual(report);
  return report;
}

const filmsOf = ({ figures }: Awaited<ReturnType<typeof reportAt>>) => figures[0]?.value;

const change = (changes: Partial<IntegrationTarget>) => {
  if (service) service = { ...service, target: { ...service.target, ...changes } };
};

type TestChanges = Partial<Omit<IntegrationTestRequest, "integration">> & {
  integration?: Partial<IntegrationTestRequest["integration"]>;
};

/** With what is stored, unless something was changed in the panel. */
const testWith = ({ integration, ...changes }: TestChanges = {}) =>
  integrations.test({
    id: "films",
    url: "http://nas:8989/films",
    checkAddress: null,
    acceptsInvalidCertificate: false,
    ...changes,
    integration: {
      integrationId: "films",
      key: { kind: "stored" },
      credentials: {},
      extraFields: {},
      ...integration,
    },
  });

test("asks the Service with its key and reads the answers", async () => {
  expect(await reportAt(0)).toEqual({ ...resultsWith(1), isSuccessful: undefined, failure: null });
  expect(questions).toEqual([
    {
      address: "http://nas:8989/films",
      acceptsInvalidCertificate: false,
      routes: definition.routes,
      extraFields: { library: "main" },
      key: { kind: "header", name: "X-Api-Key", pattern: "{key}", text: "stored-key" },
    },
  ]);
});

test("everyone looking at the same time shares one request", async () => {
  const [one, other] = await Promise.all([reportAt(0), reportAt(0)]);
  expect(one).toEqual(other);
  expect(filmsOf(await reportAt(29))).toBe(1);
  expect(questions).toHaveLength(1);
  expect(filmsOf(await reportAt(30))).toBe(2);
});

test("the time between two questions is the one in the Settings", async () => {
  intervalInSeconds = 60;
  await reportAt(0);
  expect(filmsOf(await reportAt(59))).toBe(1);
  expect(filmsOf(await reportAt(60))).toBe(2);
});

test("figures stay for three intervals of failures, and then they are gone", async () => {
  await reportAt(0);
  fetchFailure = "unreachable";
  expect(await reportAt(30)).toMatchObject({ figures: resultsWith(1).figures });
  expect(await reportAt(90)).toEqual({
    figures: resultsWith(1).figures,
    list: resultsWith(1).list,
    failure: "unreachable",
  });
  expect(await reportAt(91)).toEqual({ figures: nothing, list: null, failure: "unreachable" });
  fetchFailure = null;
  expect(await reportAt(120)).toMatchObject({ failure: null });
});

test("what is wrong with an answer is said as well", async () => {
  readFailure = "answer-changed";
  expect(await reportAt(0)).toEqual({ figures: nothing, list: null, failure: "answer-changed" });
});

test("what a Service hides is not in its report, with or without figures", async () => {
  if (service) service = { ...service, hiddenFigures: ["films"], hidesList: true };
  expect(await reportAt(0)).toEqual({
    figures: [resultsWith(1).figures[1]],
    list: null,
    failure: null,
  });
  expect(await reportAt(500)).toMatchObject({ figures: [{ id: "state" }] });
  fetchFailure = "unreachable";
  expect(await reportAt(1000)).toMatchObject({ figures: [nothing[1]], list: null });
});

test("choosing what to hide does not ask again", async () => {
  await reportAt(0);
  if (service) service = { ...service, hiddenFigures: ["state"] };
  await reportAt(1);
  expect(questions).toHaveLength(1);
});

test("a Service without an Integration is not found", async () => {
  await expect(integrations.getReport("other")).rejects.toEqual(new RefusedError("not-found"));
  service = undefined;
  await expect(integrations.getReport("films")).rejects.toEqual(new RefusedError("not-found"));
});

test("a key that is missing is not asked with, unless none is needed", async () => {
  change({ key: null });
  expect(await reportAt(0)).toMatchObject({ figures: nothing, failure: "missing-key" });
  expect(questions).toEqual([]);
  change({ definition: { ...definition, key: { kind: "none" } } });
  expect(await reportAt(1)).toMatchObject({ failure: null });
  expect(questions).toMatchObject([{ key: { kind: "none" } }]);
});

test("a key that is not needed is not sent", async () => {
  change({ definition: { ...definition, key: { kind: "none" } } });
  await reportAt(0);
  expect(JSON.stringify(questions)).not.toContain("stored-key");
});

test("an extra field left empty has its default", async () => {
  change({ extraFields: { library: "" } });
  await reportAt(0);
  change({ extraFields: { library: "kids" } });
  await reportAt(1);
  change({
    extraFields: {},
    definition: { ...definition, extraFields: [{ name: "library", label: "Library" }] },
  });
  await reportAt(2);
  expect(questions.map(({ extraFields }) => extraFields)).toEqual([
    { library: "main" },
    { library: "kids" },
    {},
  ]);
});

test("a refused key is not tried again by itself", async () => {
  await reportAt(0);
  fetchFailure = "wrong-key";
  expect(await reportAt(30)).toMatchObject({ failure: "wrong-key" });
  for (const second of [60, 120, 100_000]) await reportAt(second);
  expect(questions).toHaveLength(2);
  expect(await reportAt(100_001)).toEqual({ figures: nothing, list: null, failure: "wrong-key" });
});

test.each<[string, Partial<IntegrationTarget>]>([
  ["the key", { key: "other-key" }],
  ["the address", { address: "http://nas:7878" }],
  ["the Integration", { integrationId: "series" }],
  ["the definition", { definition: { ...definition, routes: [{ name: "films", path: "/all" }] } }],
  ["an extra field", { extraFields: { library: "kids" } }],
  ["the choice about certificates", { acceptsInvalidCertificate: true }],
])("a refused key is tried again once %s changes", async (_what, changes) => {
  fetchFailure = "wrong-key";
  await reportAt(0);
  fetchFailure = null;
  change(changes);
  expect(await reportAt(1)).toMatchObject({ failure: null });
});

test("figures from another address, key or Integration are not shown", async () => {
  await reportAt(0);
  fetchFailure = "unreachable";
  change({ address: "http://other:8989" });
  expect(await reportAt(1)).toMatchObject({ figures: nothing, list: null });
});

test("a change while a question is on its way is asked about, and has the last word", async () => {
  const before = reportAt(0);
  // Until the first question has left.
  while (questions.length === 0) await Promise.resolve();
  change({ address: "http://other:8989" });
  const after = reportAt(0);
  expect([filmsOf(await before), filmsOf(await after)]).toEqual([1, 2]);
  expect(filmsOf(await reportAt(1))).toBe(2);
});

test("a test says everything the Integration has, also what the Service hides", async () => {
  if (service) service = { ...service, hiddenFigures: ["films"], hidesList: true };
  expect(await testWith()).toEqual(resultsWith(1));
  fetchFailure = "not-json";
  expect(await testWith()).toEqual({ isSuccessful: false, reason: "not-json" });
});

test("a test asks the Check Address when there is one, with a key that was just typed", async () => {
  await testWith({
    id: "new",
    url: "https://films.example.test",
    checkAddress: "http://nas:1234",
    acceptsInvalidCertificate: true,
    integration: { key: { kind: "typed", text: "new-key" }, extraFields: { library: "kids" } },
  });
  expect(questions).toMatchObject([
    {
      address: "http://nas:1234",
      acceptsInvalidCertificate: true,
      extraFields: { library: "kids" },
      key: { text: "new-key" },
    },
  ]);
});

test("a test without a key says so without asking", async () => {
  for (const kind of ["none", "missing"] as const)
    expect(await testWith({ integration: { key: { kind } } })).toEqual({
      isSuccessful: false,
      reason: "missing-key",
    });
  expect(questions).toEqual([]);
});

test("a test of an Integration that does not exist is refused", async () => {
  await expect(testWith({ integration: { integrationId: "other" } })).rejects.toEqual(
    new RefusedError("not-found"),
  );
});

test("a stored key can be tested with other extra fields or another path", async () => {
  await testWith({ url: "http://nas:8989/", integration: { extraFields: { library: "kids" } } });
  await testWith({ url: "https://films.example.test", checkAddress: "http://nas:8989/films" });
  expect(questions.map(({ key }) => key)).toEqual([
    expect.objectContaining({ text: "stored-key" }),
    expect.objectContaining({ text: "stored-key" }),
  ]);
});

test("a stored key only goes where it was given for", async () => {
  definitions.series = definition;
  const refused: TestChanges[] = [
    { id: "other" },
    { url: "http://nas:7878/films" },
    { url: "https://nas:8989/films" },
    { url: "http://evil.test:8989/films" },
    { checkAddress: "http://evil.test" },
    { integration: { integrationId: "series" } },
  ];
  for (const changes of refused)
    await expect(testWith(changes)).rejects.toEqual(new RefusedError("invalid-request"));

  for (const changes of [
    { routes: [{ name: "films", path: "/everything" }] },
    { key: { kind: "header" as const, name: "X-Other", pattern: "{key}" } },
    { key: { kind: "query" as const, name: "key" } },
  ]) {
    definitions.films = { ...definition, ...changes };
    await expect(testWith()).rejects.toEqual(new RefusedError("invalid-request"));
  }
  expect(questions).toEqual([]);

  definitions.films = { ...definition, name: "Other name", figures: definition.figures };
  expect(await testWith()).toMatchObject({ isSuccessful: true });
});

test("a test of what is saved ends the pause, unless the key is refused again", async () => {
  fetchFailure = "wrong-key";
  await reportAt(0);
  await testWith();
  await reportAt(100);
  expect(questions).toHaveLength(2);

  fetchFailure = null;
  await testWith();
  expect(await reportAt(101)).toMatchObject({ failure: null });
  expect(filmsOf(await reportAt(130))).toBe(4);
});

test("a test of a key that is not saved says nothing about the one that is", async () => {
  fetchFailure = "wrong-key";
  await reportAt(0);
  fetchFailure = null;
  await testWith({ integration: { key: { kind: "typed", text: "other-key" } } });
  expect(await reportAt(100)).toMatchObject({ figures: nothing, failure: "wrong-key" });
  expect(questions).toHaveLength(2);
});
