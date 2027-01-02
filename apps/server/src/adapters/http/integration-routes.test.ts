import { randomUUID } from "node:crypto";
import {
  defaultHeader,
  integrationReportSchema,
  integrationsSchema,
  type Page,
  type Service,
  type ServiceIntegration,
} from "@varanda/contract";
import request from "supertest";
import { afterEach, beforeEach, expect, test } from "vitest";
import { createTestApp } from "../../test-app.ts";

let context: ReturnType<typeof createTestApp>;
let cookie: string;

beforeEach(async () => {
  context = createTestApp();
  cookie = await context.logIn();
});

afterEach(() => context.dispose());

const send = (method: "get" | "put" | "post", path: string, body?: object) =>
  request(context.app)[method](`/api${path}`).set("Cookie", cookie).send(body);

const integration: ServiceIntegration = {
  integrationId: "portainer",
  key: { kind: "typed", text: "secret" },
  credentials: {},
  extraFields: { environment: "2" },
  hiddenFigures: ["stopped"],
  hidesList: false,
};
const portainer: Service = {
  id: randomUUID(),
  name: "Portainer",
  url: "https://portainer.example.com",
  shownAs: "banner",
  size: null,
  surface: {},
  isChecked: false,
  isShortcut: false,
  icon: null,
  hasIconBackground: false,
  checkAddress: null,
  acceptsInvalidCertificate: true,
  integration,
};
const groupId = randomUUID();
const pageWith = (...services: Service[]): Page => ({
  width: "normal",
  header: defaultHeader,
  blocks: [
    {
      kind: "group",
      id: groupId,
      name: "Containers",
      columns: 4,
      isCollapsible: false,
      background: null,
      hasNameBackground: true,
      serviceSurface: {},
      services,
    },
  ],
});
/** The Service with a key in this state, as the browser knows it. */
const withKey = (kind: "none" | "stored" | "missing", values: Partial<Service> = {}): Service => ({
  ...portainer,
  ...values,
  integration: { ...integration, key: { kind } },
});
const save = (before: Page, after: Page) => send("put", "/page", { before, after });
const saveFirst = async (service = portainer) => {
  const { body: before } = await send("get", "/page");
  return save(before, pageWith(service)).expect(200);
};
const readReport = async () => {
  const { body } = await send("get", `/services/${portainer.id}/figures`).expect(200);
  return integrationReportSchema.parse(body);
};
const testRequest = (service: Service) => {
  const { id, url, checkAddress, acceptsInvalidCertificate } = service;
  const { integrationId, key, credentials, extraFields } = service.integration ?? integration;
  return {
    id,
    url,
    checkAddress,
    acceptsInvalidCertificate,
    integration: { integrationId, key, credentials, extraFields },
  };
};

test("lists the ready-made Integrations, with everything there is to read before choosing one", async () => {
  const { body } = await send("get", "/integrations").expect(200);

  expect(integrationsSchema.parse(body)).toEqual(body);
  expect(body.integrations.map(({ id }: { id: string }) => id)).toEqual([
    "bazarr",
    "beszel",
    "cleanuparr",
    "jellyfin",
    "maintainerr",
    "nginx-proxy-manager",
    "pi-hole",
    "portainer",
    "prowlarr",
    "qbittorrent",
    "radarr",
    "recyclarr",
    "romm",
    "seerr",
    "sonarr",
    "teamspeak",
  ]);
  expect(body.integrations.find(({ id }: { id: string }) => id === "portainer")).toMatchObject({
    testedVersion: expect.any(String),
    definition: { origin: "builtin", name: "Portainer", routes: [{ name: "containers" }] },
  });
});

test("keeps the Integration of a Service, and its key to itself", async () => {
  const saved = await saveFirst();

  expect(saved.body).toEqual(pageWith(withKey("stored")));
  expect((await send("get", "/page")).body).toEqual(saved.body);
  const report = await readReport();
  expect(report).toMatchObject({
    figures: [
      { id: "running", value: 1 },
      { id: "total", value: 2 },
    ],
    list: { rows: [{ title: "films" }, { title: "music" }], remainingCount: 0 },
    failure: null,
  });
  expect(context.logs()).not.toContain("secret");
});

test("the stored key outlives other changes, until it is removed", async () => {
  await saveFirst();
  const changed: Service = {
    ...withKey("stored", { name: "Docker", shownAs: "tile" }),
    url: "https://portainer.example.com/under/a/path",
    integration: {
      ...integration,
      key: { kind: "stored" },
      credentials: {},
      extraFields: {},
      hiddenFigures: [],
      hidesList: true,
    },
  };
  const saved = await save(pageWith(withKey("stored")), pageWith(changed)).expect(200);
  expect(saved.body).toEqual(pageWith(changed));
  expect(await readReport()).toMatchObject({ list: null, failure: null });

  const open: Service = { ...changed, integration: { ...integration, key: { kind: "none" } } };
  await save(pageWith(changed), pageWith(open)).expect(200, pageWith(open));
  expect((await readReport()).failure).toBe("missing-key");
});

test.each<[string, Partial<Service>, Partial<Service>]>([
  ["another link", {}, { url: "https://elsewhere.example.com" }],
  ["another port", {}, { url: "https://portainer.example.com:9443" }],
  ["a Check Address elsewhere", {}, { checkAddress: "http://192.168.1.10:9000" }],
  ["no Check Address anymore", { checkAddress: "http://192.168.1.10:9000" }, {}],
])("the stored key is forgotten with %s", async (_, before, after) => {
  await saveFirst({ ...portainer, ...before });

  const known = pageWith(withKey("stored", before));
  const saved = await save(known, pageWith(withKey("stored", after))).expect(200);

  expect(saved.body).toEqual(pageWith(withKey("missing", after)));
  expect((await readReport()).failure).toBe("missing-key");
  // Nor does it come back with the address it was given for.
  await save(saved.body, pageWith(withKey("stored", before))).expect(400);
  await save(saved.body, pageWith(withKey("missing", before))).expect(200);
  expect((await readReport()).failure).toBe("missing-key");
});

test("the stored key is forgotten with another Integration, or without one", async () => {
  await saveFirst();
  const jellyfin = (key: ServiceIntegration["key"]): Service => ({
    ...portainer,
    integration: { ...integration, integrationId: "jellyfin", key },
  });

  const switched = await save(
    pageWith(withKey("stored")),
    pageWith(jellyfin({ kind: "stored" })),
  ).expect(200);
  expect(switched.body).toEqual(pageWith(jellyfin({ kind: "missing" })));

  await saveFirst();
  const plain: Service = { ...portainer, integration: null };
  await save(pageWith(withKey("stored")), pageWith(plain)).expect(200, pageWith(plain));
  await send("get", `/services/${portainer.id}/figures`).expect(404);
  await save(pageWith(plain), pageWith(withKey("stored"))).expect(400);
});

test("the stored key stays when only the link changes, because the Check Address is asked", async () => {
  const checkAddress = "http://192.168.1.10:9000";
  await saveFirst({ ...portainer, checkAddress });
  const moved = withKey("stored", { checkAddress, url: "https://elsewhere.example.com" });

  const before = pageWith(withKey("stored", { checkAddress }));
  await save(before, pageWith(moved)).expect(200, pageWith(moved));

  expect((await readReport()).failure).toBeNull();
});

test("a new key can come together with a new address", async () => {
  await saveFirst();
  const moved = { ...portainer, url: "https://elsewhere.example.com" };

  await save(pageWith(withKey("stored")), pageWith(moved)).expect(200);

  expect((await readReport()).failure).toBeNull();
});

const typed = (text: string) => ({ kind: "typed" as const, text });
const stored = { kind: "stored" as const };
const missing = { kind: "missing" as const };
/** The Service with a login in place of its key. */
const withLogin = (
  credentials: ServiceIntegration["credentials"],
  values: Partial<Service> = {},
): Service => ({
  ...portainer,
  ...values,
  integration: { ...integration, key: { kind: "none" }, credentials },
});

test("each credential of a login is kept to itself, and one can change without the other", async () => {
  const login = { email: typed("secret@example.test"), password: typed("secret") };
  const saved = await saveFirst(withLogin(login));
  expect(saved.body).toEqual(pageWith(withLogin({ email: stored, password: stored })));

  const changed = withLogin({ email: stored, password: typed("other-secret") });
  const again = await save(saved.body, pageWith(changed)).expect(200);
  expect(again.body).toEqual(saved.body);
  const { target } = (await context.storage.integrationStore.findService(portainer.id)) ?? {};
  expect(target?.credentials).toEqual({ email: "secret@example.test", password: "other-secret" });

  const cleared = pageWith(withLogin({ email: stored }));
  await save(saved.body, cleared).expect(200, cleared);
  await save(cleared, pageWith(withLogin({ email: stored, password: stored }))).expect(400);
  expect(context.logs()).not.toContain("secret");
});

test("a login is forgotten with another address or Integration, except what is typed again", async () => {
  const login = { email: typed("secret@example.test"), password: typed("secret") };
  const both = { email: stored, password: stored };
  const url = "https://elsewhere.example.com";

  const { body: known } = await saveFirst(withLogin(login));
  const moved = pageWith(withLogin({ email: stored, password: typed("secret") }, { url }));
  const saved = await save(known, moved).expect(200);
  expect(saved.body).toEqual(pageWith(withLogin({ email: missing, password: stored }, { url })));
  const { target } = (await context.storage.integrationStore.findService(portainer.id)) ?? {};
  expect(target?.credentials).toEqual({ password: "secret" });

  const { body: here } = await saveFirst(withLogin(login));
  const switched = (credentials: ServiceIntegration["credentials"]): Service => ({
    ...portainer,
    integration: { ...integration, integrationId: "jellyfin", key: { kind: "none" }, credentials },
  });
  await save(here, pageWith(switched(both))).expect(
    200,
    pageWith(switched({ email: missing, password: missing })),
  );
});

test("an Integration can be tested before it is saved", async () => {
  const typed = await send("post", "/integration-tests", testRequest(portainer)).expect(200);
  expect(typed.body).toMatchObject({
    isSuccessful: true,
    figures: [{ id: "running" }, { id: "stopped" }, { id: "total" }],
  });
  await send("post", "/integration-tests", testRequest(withKey("stored"))).expect(400);
  expect((await send("post", "/integration-tests", testRequest(withKey("none")))).body).toEqual({
    isSuccessful: false,
    reason: "missing-key",
  });
  await send("post", "/integration-tests", {}).expect(400);

  await saveFirst();
  const here = await send("post", "/integration-tests", testRequest(withKey("stored")));
  expect(here.body).toMatchObject({ isSuccessful: true });
  const elsewhere = withKey("stored", { url: "https://elsewhere.example.com" });
  await send("post", "/integration-tests", testRequest(elsewhere)).expect(400);
  expect(context.logs()).not.toContain("secret");
});

test("Integrations are closed to people who are not logged in", async () => {
  await saveFirst();
  const loggedOut = request(context.app);

  await loggedOut.get("/api/integrations").expect(401);
  await loggedOut.get(`/api/services/${portainer.id}/figures`).expect(401);
  await loggedOut.post("/api/integration-tests").send(testRequest(portainer)).expect(401);
});
