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

const choose = (name: string) =>
  request(context.app).post("/api/icons").set("Cookie", cookie).send({ name });

test("finds an icon and keeps a copy of it", async () => {
  const found = await request(context.app)
    .get("/api/icons?search=jellyfin")
    .set("Cookie", cookie)
    .expect(200);
  expect(found.body).toEqual({ exact: "jellyfin", names: ["jellyfin"] });

  const { imageIds } = (await choose("jellyfin").expect(201)).body;
  const image = await request(context.app).get(`/api/images/${imageIds[0]}`).expect(200);
  expect(image.body.toString()).toBe('<svg id="jellyfin"/>');
});

test("keeps both of two, and the one there is when the other is missing", async () => {
  expect((await choose("github").expect(201)).body.imageIds).toHaveLength(2);
  expect((await choose("half").expect(201)).body.imageIds).toHaveLength(1);
});

test("refuses an icon that is not in the collection", async () => {
  expect((await choose("../secret").expect(404)).body).toEqual({ error: "not-found" });
});

test("serves a sandboxed preview for an icon in the collection and refuses others", async () => {
  const preview = await request(context.app)
    .get("/api/icons/Jellyfin")
    .set("Cookie", cookie)
    .expect(200);
  expect(preview.headers["content-type"]).toContain("image/svg+xml");
  expect(preview.headers["content-security-policy"]).toContain("sandbox");
  expect(preview.headers["x-content-type-options"]).toBe("nosniff");
  expect(preview.body.toString()).toBe('<svg id="jellyfin"/>');

  // Prefers the plain file when light/dark variants exist, and falls back when a file is missing.
  const github = await request(context.app)
    .get("/api/icons/github")
    .set("Cookie", cookie)
    .expect(200);
  expect(github.body.toString()).toBe('<svg id="github"/>');

  const half = await request(context.app).get("/api/icons/half").set("Cookie", cookie).expect(200);
  expect(half.body.toString()).toBe('<svg id="half"/>');

  await request(context.app).get("/api/icons/unknown-app").set("Cookie", cookie).expect(404);
});

test("the collection is closed to people who are not logged in", async () => {
  await request(context.app).get("/api/icons?search=jellyfin").expect(401);
  await request(context.app).get("/api/icons/jellyfin").expect(401);
  await request(context.app).post("/api/icons").send({ name: "jellyfin" }).expect(401);
});
