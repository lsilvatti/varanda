import request from "supertest";
import { afterEach, beforeEach, expect, test } from "vitest";
import { createTestApp } from "./test-app.ts";

let context: ReturnType<typeof createTestApp>;

beforeEach(() => {
  context = createTestApp();
});

afterEach(() => context.dispose());

test("health reports failure when the database is unavailable, without leaking details", async () => {
  await request(context.app).get("/api/health").expect(200);

  context.database.$client.close();

  const response = await request(context.app).get("/api/health").expect(500);
  expect(response.body).toEqual({ error: "internal-error" });
});

test("page routes serve the web app", async () => {
  const page = await request(context.app).get("/any/page").expect(200);
  expect(page.text).toContain("Varanda");
});
