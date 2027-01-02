import { randomUUID } from "node:crypto";
import { defaultHeader } from "@varanda/contract";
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

const send = (method: "get" | "put", path: string, body?: object) =>
  request(context.app)[method](`/api${path}`).set("Cookie", cookie).send(body);

test("reports the status of a Service, and remembers it", async () => {
  const plex = {
    id: randomUUID(),
    name: "Plex",
    url: "http://plex",
    shownAs: "banner",
    size: null,
    surface: {},
    isChecked: true,
    isShortcut: false,
    icon: null,
    hasIconBackground: false,
    checkAddress: null,
    acceptsInvalidCertificate: false,
    integration: null,
  };
  const media = {
    id: randomUUID(),
    name: "Media",
    kind: "group" as const,
    columns: 4,
    isCollapsible: false,
    background: null,
    hasNameBackground: true,

    serviceSurface: {},
    services: [plex],
  };
  await send("put", "/page", {
    before: { width: "normal", header: defaultHeader, blocks: [] },
    after: { width: "normal", header: defaultHeader, blocks: [media] },
  }).expect(200);
  await context.monitor.checkAll();

  const { body } = await send("get", "/statuses").expect(200);

  expect(body.statuses).toEqual([
    {
      serviceId: plex.id,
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
    temperatureUnit: "celsius",
    sizeUnit: "automatic",
    statusShownAs: "text",
    hidesEditingButton: false,
    openNetworks: [],
    trustedProxies: [],
    customJavaScript: [],
    integrationIntervalInSeconds: 30,
  });

  const changed = {
    checkIntervalInSeconds: 30,
    integrationIntervalInSeconds: 300,
    searchEngine: "duckduckgo",
    opensInNewTab: true,
    temperatureUnit: "celsius",
    sizeUnit: "binary",
    statusShownAs: "dot",
    hidesEditingButton: false,
    openNetworks: [],
    trustedProxies: [],
    customJavaScript: [],
  };
  await send("put", "/settings", { ...changed, checkIntervalInSeconds: 120 }).expect(200);
  await send("put", "/settings", changed).expect(200);
  await send("put", "/settings", { ...changed, checkIntervalInSeconds: 1 }).expect(400);
  await send("put", "/settings", { ...changed, integrationIntervalInSeconds: 9 }).expect(400);
  await send("put", "/settings", {
    ...changed,
    searchEngine: "unknown",
    opensInNewTab: true,
    temperatureUnit: "celsius",
    sizeUnit: "automatic",
    statusShownAs: "text",
    hidesEditingButton: false,
    openNetworks: [],
    trustedProxies: [],
    customJavaScript: [],
  }).expect(400);

  const after = await send("get", "/settings").expect(200);
  expect(after.body).toEqual(changed);
});
