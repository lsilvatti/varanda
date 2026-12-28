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

const send = (method: "get" | "post" | "put", path: string, body?: object) =>
  request(context.app)[method](`/api${path}`).set("Cookie", cookie).send(body);

test("reports the status of a Service, and remembers it", async () => {
  const { body: page } = await send("post", "/groups", { name: "Media" });
  await send("post", "/services", {
    groupId: page.groups[0].id,
    name: "Plex",
    url: "http://plex",
    shownAs: "banner",
    isChecked: true,
    checkAddress: null,
    acceptsInvalidCertificate: false,
  }).expect(201);
  await context.monitor.checkAll();

  const { body } = await send("get", "/statuses").expect(200);

  expect(body.statuses).toEqual([
    {
      serviceId: expect.any(String),
      state: "online",
      since: "2030-01-01T00:00:00.000Z",
      latencyInMilliseconds: 12,
    },
  ]);
  expect(await context.storage.statusStore.readAll()).toHaveLength(1);
});

test("settings have defaults, can be changed, and have limits", async () => {
  const before = await send("get", "/settings").expect(200);
  expect(before.body).toEqual({
    checkIntervalInSeconds: 60,
    searchEngine: "google",
    opensInNewTab: false,
    customJavaScript: [],
  });

  const changed = {
    checkIntervalInSeconds: 30,
    searchEngine: "duckduckgo",
    opensInNewTab: true,
    customJavaScript: [],
  };
  await send("put", "/settings", { ...changed, checkIntervalInSeconds: 120 }).expect(200);
  await send("put", "/settings", changed).expect(200);
  await send("put", "/settings", { ...changed, checkIntervalInSeconds: 1 }).expect(400);
  await send("put", "/settings", {
    ...changed,
    searchEngine: "unknown",
    opensInNewTab: true,
    customJavaScript: [],
  }).expect(400);

  const after = await send("get", "/settings").expect(200);
  expect(after.body).toEqual(changed);
});
