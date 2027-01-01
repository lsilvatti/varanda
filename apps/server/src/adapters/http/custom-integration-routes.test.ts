import { randomUUID } from "node:crypto";
import {
  type CustomIntegration,
  defaultHeader,
  integrationSchema,
  integrationsSchema,
  type Page,
  type Service,
  type ServiceIntegration,
} from "@varanda/contract";
import request from "supertest";
import { afterEach, beforeEach, expect, test } from "vitest";
import { readyMadeIntegrations } from "../../integrations/ready-made.ts";
import { createTestApp } from "../../test-app.ts";

let context: ReturnType<typeof createTestApp>;
let cookie: string;

beforeEach(async () => {
  context = createTestApp();
  cookie = await context.logIn();
});

afterEach(() => context.dispose());

const send = (method: "get" | "put" | "post" | "delete", path: string, body?: object) =>
  request(context.app)[method](`/api${path}`).set("Cookie", cookie).send(body);

/** The test app answers as a Portainer whose key is "secret". */
const definition: CustomIntegration = {
  integrationFormat: 1,
  origin: "created",
  name: "Containers",
  key: { kind: "header", name: "X-API-Key", pattern: "{key}" },
  extraFields: [{ name: "environment", label: "Environment", default: "1" }],
  routes: [{ name: "containers", path: "/api/{environment}/containers" }],
  figures: [
    { id: "total", description: "Total", expression: "length(containers)", unit: "number" },
  ],
};

const create = async (values: Partial<CustomIntegration> = {}) => {
  const { body } = await send("post", "/integrations", { ...definition, ...values }).expect(201);
  return integrationSchema.parse(body);
};
const list = async () =>
  integrationsSchema.parse((await send("get", "/integrations").expect(200)).body).integrations;
const ownOnes = async () =>
  (await list()).filter(({ definition }) => definition.origin !== "builtin");

const serviceWith = (name: string, integration: Partial<ServiceIntegration>): Service => ({
  id: randomUUID(),
  name,
  url: `https://${name.toLowerCase()}.example.com`,
  shownAs: "banner",
  size: null,
  surface: {},
  isChecked: false,
  isShortcut: false,
  icon: null,
  hasIconBackground: false,
  checkAddress: null,
  acceptsInvalidCertificate: false,
  integration: {
    integrationId: "portainer",
    key: { kind: "typed", text: "secret" },
    credentials: {},
    extraFields: {},
    hiddenFigures: [],
    hidesList: false,
    ...integration,
  },
});
const readPage = async (): Promise<Page> => (await send("get", "/page").expect(200)).body;
const saveServices = async (...services: Service[]) => {
  const after: Page = {
    width: "normal",
    header: defaultHeader,
    blocks: [
      {
        kind: "group",
        id: randomUUID(),
        name: "Containers",
        columns: 4,
        isCollapsible: false,
        background: null,
        hasNameBackground: true,
        serviceSurface: {},
        services,
      },
    ],
  };
  await send("put", "/page", { before: await readPage(), after }).expect(200);
};
const integrationsOnPage = async () =>
  (await readPage()).blocks.flatMap((block) =>
    block.kind === "group" ? block.services.map(({ integration }) => integration) : [],
  );
const readReport = async ({ id }: Service) =>
  (await send("get", `/services/${id}/figures`).expect(200)).body;

test("an Integration that was created is listed after the ready-made ones, and works", async () => {
  const created = await create();
  expect(created).toEqual({ id: expect.any(String), testedVersion: null, definition });
  const second = await create({ name: "Another" });

  const integrations = await list();
  expect(integrations).toHaveLength(readyMadeIntegrations.length + 2);
  expect(integrations.slice(-2)).toEqual([created, second]);

  const service = serviceWith("Docker", { integrationId: created.id });
  await saveServices(service);
  expect(await readReport(service)).toMatchObject({
    figures: [{ id: "total", value: 2 }],
    failure: null,
  });
});

test.each<[string, object, string]>([
  ["breaks a rule", { ...definition, routes: [] }, "integration-not-accepted"],
  ["calls itself ready-made", { ...definition, origin: "builtin" }, "integration-not-accepted"],
  [
    "names a login with a session",
    { ...definition, key: { kind: "session", login: "pi-hole" } },
    "integration-not-accepted",
  ],
  ["has something unknown", { ...definition, code: "1" }, "integration-not-accepted"],
  ["is newer than Varanda", { ...definition, integrationFormat: 2 }, "integration-too-new"],
])(
  "a definition that %s is neither added nor takes the place of another",
  async (_, body, error) => {
    const created = await create();

    await send("post", "/integrations", body).expect(400, { error });
    await send("put", `/integrations/${created.id}`, body).expect(400, { error });

    expect(await ownOnes()).toEqual([created]);
  },
);

test("an edit keeps the identifier, the place in the list and where it came from", async () => {
  const imported = await create({ origin: "imported" });
  const other = await create({ name: "Other" });
  const changed = { ...definition, name: "Docker" };

  const { body } = await send("put", `/integrations/${imported.id}`, changed).expect(200);

  const edited = { ...imported, definition: { ...changed, origin: "imported" } };
  expect(body).toEqual(edited);
  expect(await ownOnes()).toEqual([edited, other]);
});

test("ready-made Integrations can be neither edited nor deleted", async () => {
  const before = await list();
  const error = "integration-ready-made";

  await send("put", "/integrations/portainer", definition).expect(403, { error });
  await send("delete", "/integrations/portainer").expect(403, { error });

  expect(await list()).toEqual(before);
});

test("an Integration that does not exist can be neither edited, duplicated nor deleted", async () => {
  const path = `/integrations/${randomUUID()}`;
  await send("put", path, definition).expect(404, { error: "not-found" });
  await send("post", `${path}/duplicate`, {}).expect(404, { error: "not-found" });
  await send("delete", path).expect(404, { error: "not-found" });
});

test("every ready-made Integration can be duplicated, and its copy edited", async () => {
  for (const { id, definition } of readyMadeIntegrations) {
    const { body } = await send("post", `/integrations/${id}/duplicate`, {}).expect(201);
    const copy = integrationSchema.parse(body);
    expect(copy).toEqual({
      id: expect.not.stringMatching(id),
      testedVersion: null,
      definition: {
        ...definition,
        origin: "created",
        name: `${definition.name} copy`,
        // Only what comes with Varanda may log in with its code.
        key: definition.key.kind === "session" ? { kind: "none" } : definition.key,
      },
    });
    await send("put", `/integrations/${copy.id}`, copy.definition).expect(200);
  }
});

test("a copy gets a name that no other Integration has", async () => {
  const source = await create({ origin: "imported", name: "n".repeat(100) });
  const duplicate = async (id: string, body: object = {}) =>
    (await send("post", `/integrations/${id}/duplicate`, body).expect(201)).body.definition;

  expect((await duplicate("portainer")).name).toBe("Portainer copy");
  expect((await duplicate("portainer")).name).toBe("Portainer copy 2");
  expect((await duplicate("portainer", { name: "Cópia de Portainer" })).name).toBe(
    "Cópia de Portainer",
  );
  expect((await duplicate("portainer", { name: "portainer" })).name).toBe("portainer 2");

  // A copy of what came from someone else did too.
  expect(await duplicate(source.id)).toEqual({
    ...source.definition,
    name: `${"n".repeat(95)} copy`,
  });
  expect((await duplicate(source.id)).name).toBe(`${"n".repeat(93)} copy 2`);
  await send("post", "/integrations/portainer/duplicate", { name: "" }).expect(400);
});

test("an Integration in use cannot be deleted, and the refusal names its Services", async () => {
  const { id } = await create();
  await saveServices(
    serviceWith("Docker", { integrationId: id }),
    serviceWith("Portainer", {}),
    serviceWith("Podman", { integrationId: id }),
  );

  await send("delete", `/integrations/${id}`).expect(409, {
    error: "integration-in-use",
    services: ["Docker", "Podman"],
  });
  expect(await ownOnes()).toHaveLength(1);

  await saveServices(serviceWith("Portainer", {}));
  await send("delete", `/integrations/${id}`).expect(200, {});
  expect(await ownOnes()).toEqual([]);
});

test.each<[string, Partial<CustomIntegration>]>([
  ["the path of a route", { routes: [{ name: "containers", path: "/other/containers" }] }],
  ["one more route", { routes: [...definition.routes, { name: "more", path: "/more" }] }],
  ["another header", { key: { kind: "header", name: "Authorization", pattern: "{key}" } }],
  ["the key in the address", { key: { kind: "query", name: "key" } }],
])("the keys of its Services are forgotten with %s", async (_, values) => {
  const { id } = await create();
  const docker = serviceWith("Docker", { integrationId: id });
  const open = serviceWith("Open", { integrationId: id, key: { kind: "none" } });
  const portainer = serviceWith("Portainer", {});
  await saveServices(docker, open, portainer);
  expect((await readReport(docker)).failure).toBeNull();

  await send("put", `/integrations/${id}`, { ...definition, ...values }).expect(200);

  expect((await integrationsOnPage()).map((integration) => integration?.key)).toEqual([
    { kind: "missing" },
    { kind: "none" },
    { kind: "stored" },
  ]);
  expect((await readReport(docker)).failure).toBe("missing-key");
  expect((await readReport(portainer)).failure).toBeNull();
  // Nor do they come back with the definition they were given for.
  await send("put", `/integrations/${id}`, definition).expect(200);
  expect((await readReport(docker)).failure).toBe("missing-key");
  const stored = await context.storage.integrationStore.findService(docker.id);
  expect(stored?.target.key).toBeNull();
});

test("a key that is not needed anymore is forgotten, and not asked for again", async () => {
  const { id } = await create();
  await saveServices(serviceWith("Docker", { integrationId: id }));

  await send("put", `/integrations/${id}`, { ...definition, key: { kind: "none" } }).expect(200);

  expect((await integrationsOnPage())[0]?.key).toEqual({ kind: "none" });
});

test("an edit of what is shown keeps the keys, and reaches the Services at once", async () => {
  const { id } = await create();
  const docker = serviceWith("Docker", { integrationId: id });
  await saveServices(docker);
  await readReport(docker);
  const [total] = definition.figures;

  const figures = [{ ...total, description: "All of them", expression: "`7`" }];
  await send("put", `/integrations/${id}`, { ...definition, name: "Docker", figures }).expect(200);

  expect((await integrationsOnPage())[0]?.key).toEqual({ kind: "stored" });
  expect(await readReport(docker)).toMatchObject({
    figures: [{ description: "All of them", value: 7 }],
    failure: null,
  });
});

test("the values of an extra field that is gone do not stay in its Services", async () => {
  const field = (name: string) => ({ name, label: name });
  const names = ["one", "two", "three"];
  const { id } = await create({
    routes: [{ name: "all", path: "/" }],
    extraFields: names.map(field),
  });
  const extraFields = { one: "1", two: "2", three: "3" };
  await saveServices(serviceWith("Docker", { integrationId: id, extraFields }));

  await send("put", `/integrations/${id}`, {
    ...definition,
    routes: [{ name: "all", path: "/" }],
    extraFields: [field("two"), field("four")],
  }).expect(200);

  // Otherwise four values would be too many, and the Page could not be saved.
  expect((await integrationsOnPage())[0]).toMatchObject({
    extraFields: { two: "2" },
    key: { kind: "stored" },
  });
});

const draft = {
  key: definition.key,
  extraFields: definition.extraFields,
  routes: definition.routes,
  figures: definition.figures,
};
const liveTest = {
  definition: draft,
  address: "https://portainer.example.com",
  acceptsInvalidCertificate: true,
  key: { kind: "typed", text: "secret" },
  extraFields: { environment: "2" },
};

test("a definition can be tested before it is saved, without keeping anything", async () => {
  const before = await context.storage.configurationStore.read();

  const { body } = await send("post", "/integration-draft-tests", liveTest).expect(200);

  expect(JSON.parse(body.answers.containers)).toHaveLength(2);
  expect(body.preview).toMatchObject({ figures: [{ id: "total", value: 2 }], failure: null });
  expect(await context.storage.configurationStore.read()).toEqual(before);
  expect(context.logs()).not.toMatch(/secret|portainer\.example\.com|films/);

  const wrong = { ...liveTest, key: { kind: "typed", text: "wrong-secret" } };
  await send("post", "/integration-draft-tests", wrong).expect(200, {
    isSuccessful: false,
    reason: "wrong-key",
  });
});

test("a test of a definition never takes the key of a Service", async () => {
  await saveServices(serviceWith("Portainer", {}));

  for (const kind of ["stored", "missing"]) {
    await send("post", "/integration-draft-tests", { ...liveTest, key: { kind } }).expect(400);
  }
  await send("post", "/integration-draft-tests", { ...liveTest, key: { kind: "none" } }).expect(
    200,
    { isSuccessful: false, reason: "missing-key" },
  );
});

test("answers pasted by hand are read as if the Service had given them", async () => {
  const example = {
    answers: { containers: `[{"name":"films"}]` },
    figures: definition.figures,
    list: { rows: "containers", title: "name" },
  };
  const { body } = await send("post", "/integration-example-tests", example).expect(200);
  expect(body).toMatchObject({
    figures: [{ id: "total", value: 1 }],
    list: { rows: [{ title: "films" }] },
    failure: null,
  });
  expect(context.logs()).not.toContain("films");
  await send("post", "/integration-example-tests", { ...example, answers: undefined }).expect(400);
});

test("a pasted answer may have the 10 MB of a real one, and no more", async () => {
  // Larger than other requests may be. Each quote takes two places on the way.
  const answerOf = (bytes: number) => `["${'\\"'.repeat((bytes - 4) / 2)}"]`;
  const read = async (bytes: number) =>
    (
      await send("post", "/integration-example-tests", {
        answers: { containers: answerOf(bytes) },
        figures: definition.figures,
      }).expect(200)
    ).body;

  expect(await read(10_000_000)).toMatchObject({ figures: [{ value: 1 }], failure: null });
  expect(await read(10_000_002)).toMatchObject({
    figures: [{ value: null }],
    failure: "answer-too-large",
  });
});

test("everything about custom Integrations is closed to people who are not logged in", async () => {
  const { id } = await create();
  const { body: page } = await send("get", "/settings");
  await send("put", "/settings", { ...page, openNetworks: ["127.0.0.0/8"] }).expect(200);
  const visitor = request(context.app);

  await visitor.get("/api/page").expect(200);
  await visitor.post("/api/integrations").send(definition).expect(401);
  await visitor.put(`/api/integrations/${id}`).send(definition).expect(401);
  await visitor.post(`/api/integrations/${id}/duplicate`).send({}).expect(401);
  await visitor.delete(`/api/integrations/${id}`).expect(401);
  await visitor.post("/api/integration-draft-tests").send(liveTest).expect(401);
  await visitor.post("/api/integration-example-tests").send({ answers: {} }).expect(401);
});
