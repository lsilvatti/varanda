import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  type IntegrationFile,
  integrationSchema,
  integrationsSchema,
  maximumIntegrationFileBytes,
} from "@varanda/contract";
import request from "supertest";
import { afterEach, beforeEach, expect, test } from "vitest";
import { createTestApp } from "../../test-app.ts";

/** People have files like this one. If it is refused, theirs are too. */
const example: IntegrationFile = JSON.parse(
  readFileSync(join(import.meta.dirname, "integration-file-format-1.json"), "utf8"),
);

let context: ReturnType<typeof createTestApp>;
let cookie: string;

beforeEach(async () => {
  context = createTestApp();
  cookie = await context.logIn();
});

afterEach(() => context.dispose());

const send = (method: "get" | "post", path: string, body?: object) =>
  request(context.app)[method](`/api${path}`).set("Cookie", cookie).send(body);
const importFile = (file: object) => send("post", "/integrations/import", file);
const imported = async (file: object) =>
  integrationSchema.parse((await importFile(file).expect(201)).body);
const exportFile = (id: string) => send("get", `/integrations/${id}/export`);
const ownOnes = async () =>
  integrationsSchema
    .parse((await send("get", "/integrations").expect(200)).body)
    .integrations.filter(({ definition }) => definition.origin !== "builtin");

test("an Integration File brings back the definition, and nothing else", async () => {
  const added = await imported(example);
  expect(added.definition).toEqual({ ...example, origin: "imported" });

  const exported = await exportFile(added.id).expect(200);

  expect(exported.body).toEqual(example);
  expect(exported.headers["content-disposition"]).toContain("attachment");
});

test("exports one created here without its origin", async () => {
  const definition = { ...example, origin: "created" };
  const { body } = await send("post", "/integrations", definition).expect(201);

  const exported = await exportFile(body.id).expect(200);

  expect(exported.body).toEqual(example);
});

test("a ready-made Integration leaves only as a copy", async () => {
  await exportFile("portainer").expect(403, { error: "integration-ready-made" });

  const { body } = await send("post", "/integrations/portainer/duplicate", {}).expect(201);

  const exported = await exportFile(body.id).expect(200);
  expect(exported.body).not.toHaveProperty("origin");
  await importFile(exported.body).expect(201);
});

test("there is nothing to export for an unknown Integration", async () => {
  await exportFile(randomUUID()).expect(404, { error: "not-found" });
});

test("importing always adds one, under a name no other has", async () => {
  const first = await imported(example);
  const second = await imported(example);
  const third = await imported({ ...example, name: "download QUEUE" });
  const likeReadyMade = await imported({ ...example, name: "Portainer" });

  expect(await ownOnes()).toEqual([first, second, third, likeReadyMade]);
  expect([second, third, likeReadyMade].map(({ definition }) => definition.name)).toEqual([
    "Download queue 2",
    "download QUEUE 3",
    "Portainer 2",
  ]);
});

test("a wrong or too new file is refused whole", async () => {
  const refused: [object, string][] = [
    [{ integrationFormat: 2, routes: "unknown" }, "integration-file-too-new"],
    [{ ...example, address: "http://10.0.0.2" }, "integration-file-not-accepted"],
    [{ ...example, origin: "created" }, "integration-file-not-accepted"],
    [{ ...example, key: { kind: "session", login: "pi-hole" } }, "integration-file-not-accepted"],
    [
      { ...example, key: { kind: "header", name: "Host", pattern: "{key}" } },
      "integration-file-not-accepted",
    ],
    [
      { ...example, key: { kind: "header", name: "X-HTTP-Method-Override", pattern: "{key}" } },
      "integration-file-not-accepted",
    ],
    [{ ...example, routes: [{ name: "queue", path: "/../x" }] }, "integration-file-not-accepted"],
  ];
  for (const [file, error] of refused) await importFile(file).expect(400, { error });

  expect(await ownOnes()).toEqual([]);
});

test("refuses a file larger than any Integration can be", async () => {
  const padded = { ...example, padding: "x".repeat(maximumIntegrationFileBytes) };

  await importFile(padded).expect(413, { error: "integration-file-too-large" });
  expect(await ownOnes()).toEqual([]);
});

test("text that is not JSON is refused as a wrong file", async () => {
  await request(context.app)
    .post("/api/integrations/import")
    .set("Cookie", cookie)
    .set("Content-Type", "application/json")
    .send("{ broken")
    .expect(400, { error: "integration-file-not-accepted" });
});

test("nothing is asked of anyone while importing", async () => {
  await imported(example);

  expect(context.outboundRequests()).toBe(0);
});

test("requires login, also before reading the file", async () => {
  await request(context.app).post("/api/integrations/import").send(example).expect(401);
  await request(context.app).get(`/api/integrations/${randomUUID()}/export`).expect(401);
});
