import request from "supertest";
import { afterEach, beforeEach, expect, test } from "vitest";
import { createTestApp } from "../../test-app.ts";

let context: ReturnType<typeof createTestApp>;

beforeEach(() => {
  context = createTestApp();
});
afterEach(() => context.dispose());

test("finds a city and its forecast, and keeps both out of the log", async () => {
  const cookie = await context.logIn();
  const get = (path: string) => request(context.app).get(`/api${path}`).set("Cookie", cookie);

  const found = await get("/cities?search=Santos&language=pt").expect(200);
  const [{ latitude, longitude }] = found.body.cities;
  const weather = await get(`/weather?latitude=${latitude}&longitude=${longitude}`).expect(200);

  expect(weather.body.forecast.now.temperature).toBe(27);
  await get("/weather?latitude=100&longitude=0").expect(400);
  expect(context.logs()).toContain("/api/cities");
  expect(context.logs()).not.toMatch(/Santos|23\.96/);
});

test("the weather is closed to people who are not logged in", async () => {
  await request(context.app).get("/api/weather?latitude=1&longitude=1").expect(401);
  await request(context.app).get("/api/cities?search=Santos&language=pt").expect(401);
});
