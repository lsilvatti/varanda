import { randomUUID } from "node:crypto";
import {
  defaultHeader,
  type FigureKind,
  type Group,
  type Page,
  type Server,
  type Service,
  usualFigureChoices,
  visitorPageSchema,
} from "@varanda/contract";
import request from "supertest";
import { afterEach, beforeEach, expect, test } from "vitest";
import { createTestApp } from "../../test-app.ts";

let context: ReturnType<typeof createTestApp>;
let cookie: string;

beforeEach(async () => {
  context = createTestApp();
  cookie = await context.logIn();
  const before = { width: "normal", header: defaultHeader, blocks: [] };
  await asAdministrator("put", "/page", { before, after: page }).expect(200);
  await context.monitor.checkAll();
});

afterEach(() => context.dispose());

const asAdministrator = (method: "get" | "put", path: string, body?: object) =>
  request(context.app)[method](`/api${path}`).set("Cookie", cookie).send(body);
const asVisitor = (path: string) => request(context.app).get(`/api${path}`);

/** Where the requests of the tests come from. */
const home = "127.0.0.0/8";

const setNetworks = async (openNetworks: string[], trustedProxies: string[] = []) => {
  const { body } = await asAdministrator("get", "/settings");
  const customJavaScript = [{ name: "Keys", content: "const key = 'private-key'" }];
  const settings = { ...body, customJavaScript, openNetworks, trustedProxies };
  await asAdministrator("put", "/settings", settings).expect(200);
};

const service = (name: string): Service => ({
  id: randomUUID(),
  name,
  url: `http://${name}`,
  shownAs: "banner",
  size: null,
  surface: {},
  isChecked: true,
  isShortcut: true,
  icon: null,
  hasIconBackground: false,
  checkAddress: "http://private-check",
  acceptsInvalidCertificate: true,
  integration: null,
});
const group = (name: string): Group => ({
  kind: "group",
  id: randomUUID(),
  name,
  columns: 4,
  isCollapsible: false,
  background: null,
  hasNameBackground: true,
  serviceSurface: {},
  services: [service(`${name}-service`)],
});
const hiddenLabels: Partial<Record<FigureKind, string>> = {
  memory: "private-memory",
  gpu: "private-gpu",
};
const server = (name: string): Server => ({
  kind: "server",
  id: randomUUID(),
  name,
  url: `https://${name}.local`,
  columns: 4,
  isCollapsible: false,
  surface: {},
  address: "http://private-glances:61208",
  username: "private-user",
  password: { kind: "typed", text: "secret" },
  acceptsInvalidCertificate: true,
  figuresShownAs: "meter",
  layout: "grid",
  almostFullPercent: 90,
  figureChoices: usualFigureChoices.map((choice) =>
    choice.kind === "processor"
      ? { ...choice, label: "Chip", shownAs: "ring", hiddenDetails: ["temperature"] }
      : { ...choice, isShown: choice.kind === "disks", label: hiddenLabels[choice.kind] ?? "" },
  ),
  disks: [
    { id: "/rootfs", name: "private-disk", isShown: false },
    { id: "/mnt/films", name: "Films", isShown: true },
  ],
  adapters: [{ id: "private-eth0", name: "private-cable", isShown: false }],
});
const [media, nas] = [group("media"), server("nas")];
const city = { name: "Santos", region: null, country: null, latitude: -23.96, longitude: -46.33 };
const pageWithWeather = (isShown: boolean): Page => ({
  width: "normal",
  header: {
    ...defaultHeader,
    weather: { city, showsCityName: true },
    parts: defaultHeader.parts.map((part) => ({
      ...part,
      isShown: part.kind !== "weather" || isShown,
    })),
  },
  blocks: [media, nas],
});
const page = pageWithWeather(false);
const weatherPath = `/weather?latitude=${city.latitude}&longitude=${city.longitude}`;
const everything = ["/page", "/settings", "/statuses", `/servers/${nas.id}/figures`, weatherPath];

test("everything requires login until the network is open, and again when it no longer is", async () => {
  for (const path of everything) await asVisitor(path).expect(401);
  await setNetworks([home]);
  await asVisitor("/page").expect(200);
  expect((await asVisitor("/access")).body).toEqual({ state: "visitor" });

  await setNetworks([]);

  for (const path of everything) await asVisitor(path).expect(401);
  expect((await asVisitor("/access")).body).toEqual({ state: "logged-out" });
});

test("a Visitor receives the Page, and nothing private", async () => {
  await setNetworks([home]);

  const answers = [];
  for (const path of everything) answers.push((await asVisitor(path)).body);
  const [seenPage, settings, statuses, report] = answers;

  expect(visitorPageSchema.parse(seenPage)).toEqual(seenPage);
  expect(seenPage.blocks.map(({ name }: Group) => name)).toEqual(["media", "nas"]);
  expect(seenPage.blocks[0].services[0].url).toBe("http://media-service");
  expect(seenPage.blocks[1].url).toBe("https://nas.local");
  expect(seenPage.blocks[1].figureChoices).toMatchObject([
    { kind: "processor", label: "Chip", shownAs: "ring" },
    { kind: "disks" },
  ]);
  expect(settings.customJavaScript).toEqual([]);
  expect(statuses.statuses).toMatchObject([{ serviceId: media.services[0]?.id, state: "online" }]);
  expect(report.figures).toEqual({
    processor: { name: "Ryzen", usedPercent: 12, temperatureInCelsius: null },
    memory: null,
    gpus: [],
    disks: [{ id: "0", name: "Films", usedPercent: 2, amount: { usedBytes: 2, totalBytes: 100 } }],
    adapters: [],
    uptimeInSeconds: null,
  });
  expect(report.history).toMatchObject([{ processor: 12, memory: null }]);
  expect(JSON.stringify(answers)).not.toMatch(/private|Santos|23\.96|rootfs|mnt/);
  await asVisitor(`/servers/${randomUUID()}/figures`).expect(404);
});

test("a Visitor sees the weather only while it is shown, and of that city alone", async () => {
  await setNetworks([home]);
  await asVisitor(weatherPath).expect(404);
  const { body: before } = await asAdministrator("get", "/page");
  const after = { ...before, header: pageWithWeather(true).header };
  await asAdministrator("put", "/page", { before, after }).expect(200);

  expect((await asVisitor("/page")).body.header.weather.city).toEqual(city);
  expect((await asVisitor(weatherPath)).body.forecast.now.temperature).toBe(27);
  await asVisitor("/weather?latitude=1&longitude=1").expect(404);
});

test("through a proxy, only a trusted one opens the Page, and never for the internet", async () => {
  const through = (headers: Record<string, string>) => asVisitor("/page").set(headers);
  const atHome = { "X-Forwarded-For": "192.168.1.20", "X-Forwarded-Proto": "https" };
  await setNetworks([home, "192.168.1.0/24"]);
  await through(atHome).expect(401);

  await setNetworks(["192.168.1.0/24"], [home]);

  await through(atHome).expect(200);
  await through({ Forwarded: 'for=192.168.1.20;proto=https, for="[fd00::1]:80"' }).expect(401);
  await through({ Forwarded: "for=192.168.1.20:5000" }).expect(200);
  await through({ "X-Forwarded-For": "192.168.1.20, 203.0.113.9" }).expect(401);
  await through({ ...atHome, "X-Real-IP": "203.0.113.9" }).expect(401);
  await through({ ...atHome, "CF-Connecting-IP": "203.0.113.9" }).expect(401);
  await asVisitor("/page").expect(401);
});

test("tells the Administrator how it sees them, and refuses networks of the internet", async () => {
  const visit = await asAdministrator("get", "/visit").expect(200);
  expect(visit.body).toEqual({ address: "127.0.0.1", verdict: "not-listed", suggestion: home });
  await asVisitor("/visit").expect(401);

  const { body } = await asAdministrator("get", "/settings");
  const refused = await asAdministrator("put", "/settings", {
    ...body,
    openNetworks: ["0.0.0.0/0"],
  });
  expect(refused.body).toEqual({ error: "network-not-private" });
});

test("a Visitor sees the figures of an Integration, and neither how nor why not", async () => {
  await setNetworks([home]);
  const integrated = (name: string, values: Partial<Service> = {}): Service => ({
    ...service(name),
    checkAddress: null,
    integration: {
      integrationId: "portainer",
      key: { kind: "typed", text: "secret" },
      credentials: { password: { kind: "typed", text: "private-password" } },
      extraFields: { environment: "private-environment" },
      hiddenFigures: ["stopped"],
      hidesList: false,
    },
    ...values,
  });
  const shown = integrated("shown");
  const failing = integrated("failing", {
    integration: {
      integrationId: "portainer",
      key: { kind: "typed", text: "private-wrong-key" },
      credentials: {},
      extraFields: {},
      hiddenFigures: ["stopped", "total"],
      hidesList: true,
    },
  });
  // A Tile has no room for figures, so nobody sees them on the Page.
  const tile = integrated("tile", { shownAs: "tile" });
  const { body: before } = await asAdministrator("get", "/page");
  const small = integrated("small", { size: "small" });
  const [first, ...others] = before.blocks;
  const services = [...first.services, shown, failing, tile, small];
  const after = { ...before, blocks: [{ ...first, services }, ...others] };
  await asAdministrator("put", "/page", { before, after }).expect(200);
  const figuresOf = ({ id }: Service) => asVisitor(`/services/${id}/figures`);

  const seenPage = (await asVisitor("/page").expect(200)).body;
  const seen = (await figuresOf(shown).expect(200)).body;
  const unseen = (await figuresOf(failing).expect(200)).body;

  expect(visitorPageSchema.parse(seenPage)).toEqual(seenPage);
  expect(
    seenPage.blocks[0].services.map((one: Service) => one.integration?.integrationId ?? null),
  ).toEqual([null, "portainer", "portainer", null, null]);
  expect(seen.figures.map(({ id, value }: { id: string; value: number }) => [id, value])).toEqual([
    ["running", 1],
    ["total", 2],
  ]);
  expect(seen.list.rows).toHaveLength(2);
  expect(unseen).toMatchObject({ figures: [{ id: "running", value: null }], list: null });
  expect([seen.failure, unseen.failure]).toEqual([null, null]);
  expect(JSON.stringify([seenPage, seen, unseen])).not.toMatch(/private|secret|stored|api|X-API/);
  const own = await asAdministrator("get", `/services/${failing.id}/figures`).expect(200);
  expect(own.body.failure).toBe("wrong-key");

  await figuresOf(tile).expect(404);
  await figuresOf(small).expect(404);
  await asAdministrator("get", `/services/${tile.id}/figures`).expect(200);
  await asVisitor(`/services/${media.services[0]?.id}/figures`).expect(404);
  await asVisitor(`/services/${randomUUID()}/figures`).expect(404);
  await asVisitor("/integrations").expect(401);
  await request(context.app).post("/api/integration-tests").send({}).expect(401);

  await setNetworks([]);
  await figuresOf(shown).expect(401);
});

test("a Visitor can only look", async () => {
  await setNetworks([home]);
  const send = request(context.app);

  await send.put("/api/page").send({}).expect(401);
  await send.put("/api/settings").send({}).expect(401);
  await send.post("/api/server-tests").send({}).expect(401);
  await send.put("/api/custom-css").send({}).expect(401);
  await asVisitor("/cities?search=Santos&language=pt").expect(401);
  await asVisitor("/icons?search=plex").expect(401);
});

test("a session that ended is told so, and then becomes a Visitor", async () => {
  await setNetworks([home]);
  const { body: whole } = await asAdministrator("get", "/page").expect(200);
  expect(whole.blocks).toHaveLength(2);
  context.passTime(31 * 24 * 60 * 60 * 1000);

  await asAdministrator("get", "/page").expect(401);

  const access = await asAdministrator("get", "/access").expect(200);
  expect(access.body).toEqual({ state: "visitor" });
  expect(String(access.get("Set-Cookie"))).toMatch(/varanda_session=;/);
});

test("search engines are asked to leave it out", async () => {
  await setNetworks([home]);
  expect((await request(context.app).get("/")).get("X-Robots-Tag")).toBe("noindex");
});
