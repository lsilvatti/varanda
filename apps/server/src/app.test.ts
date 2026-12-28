import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pino } from "pino";
import request from "supertest";
import { afterEach, beforeEach, expect, test } from "vitest";
import { createApp } from "./app.ts";
import { type AppDatabase, openDatabase } from "./database/open-database.ts";
import { administrator } from "./database/schema.ts";

let directory: string;
let database: AppDatabase;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "varanda-"));
  const webDirectory = join(directory, "web");
  mkdirSync(webDirectory);
  writeFileSync(join(webDirectory, "index.html"), "<title>Varanda</title>");
  database = openDatabase({ dataDirectory: directory });
  app = createApp({ database, webDirectory, logger: pino({ enabled: false }) });
});

afterEach(() => {
  database.$client.close();
  rmSync(directory, { recursive: true, force: true });
});

test("an installation needs setup until it has an Administrator", async () => {
  const before = await request(app).get("/api/installation").expect(200);
  expect(before.body).toEqual({ state: "needs-setup" });

  database.insert(administrator).values({ passwordHash: "hash", createdAt: new Date() }).run();

  const after = await request(app).get("/api/installation").expect(200);
  expect(after.body).toEqual({ state: "ready" });
});

test("health reports failure when the database is unavailable, without leaking details", async () => {
  await request(app).get("/api/health").expect(200);

  database.$client.close();

  const response = await request(app).get("/api/health").expect(500);
  expect(response.body).toEqual({ error: "internal-error" });
});

test("page routes serve the web app, while unknown API routes stay JSON 404s", async () => {
  const page = await request(app).get("/any/page").expect(200);
  expect(page.text).toContain("Varanda");

  const unknown = await request(app).get("/api/unknown").expect(404);
  expect(unknown.body).toEqual({ error: "not-found" });
});
