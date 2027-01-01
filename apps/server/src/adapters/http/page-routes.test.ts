import { randomUUID } from "node:crypto";
import { defaultHeader, type Group, type Page, type Service } from "@varanda/contract";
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

const service = (name: string, values: Partial<Service> = {}): Service => ({
  id: randomUUID(),
  name,
  url: `http://${name.toLowerCase()}:8080`,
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
  ...values,
});
const group = (name: string, services: Service[] = [], columns = 4): Group => ({
  id: randomUUID(),
  name,
  kind: "group" as const,
  columns,
  isCollapsible: false,
  background: null,
  hasNameBackground: true,
  serviceSurface: {},
  services,
});
const empty: Page = { width: "normal", header: defaultHeader, blocks: [] };

const getPage = async (): Promise<Page> =>
  (await request(context.app).get("/api/page").set("Cookie", cookie).expect(200)).body;

const save = (before: Page, after: object) =>
  request(context.app).put("/api/page").set("Cookie", cookie).send({ before, after });

test("a new page is empty", async () => {
  expect(await getPage()).toEqual(empty);
});

test("keeps everything about the page, in the same order", async () => {
  const jellyfin = service("Jellyfin", {
    shownAs: "tile",
    isChecked: false,
    isShortcut: true,
    checkAddress: "http://jellyfin:8096",
    acceptsInvalidCertificate: true,
    surface: { color: "#112233", radiusInPixels: 0, opacityInPercent: 40, blurInPercent: 100 },
  });
  const page: Page = {
    width: "wide",
    header: {
      staysAtTop: false,
      background: { shape: "band", surface: { opacityInPercent: 30 } },
      partSurface: { color: "accent" },
      weather: {
        city: { name: "Lima", region: null, country: "Peru", latitude: -12.04, longitude: -77.03 },
        showsCityName: false,
      },
      parts: defaultHeader.parts.toReversed().map((part) => ({ ...part, isShown: true })),
    },
    blocks: [
      {
        ...group("Media", [service("Plex", { size: "wide" }), jellyfin], 6),
        background: { opacityInPercent: 50, shadow: "soft" },
        hasNameBackground: false,
        serviceSurface: { color: "accent", borderInPixels: 2, borderColor: "primary" },
      },
      group("Network"),
    ],
  };

  await save(empty, page).expect(200);

  expect(await getPage()).toEqual(page);
});

test("refuses a size that does not exist", async () => {
  const plex = { ...service("Plex"), size: "huge" };
  const after = { ...empty, blocks: [{ ...group("Media"), services: [plex] }] };
  await save(empty, after).expect(400);
});

test("adds, moves and removes in one request", async () => {
  const [plex, jellyfin, router] = [service("Plex"), service("Jellyfin"), service("Router")];
  const [media, network, old] = [group("Media", [plex, jellyfin]), group("Network"), group("Old")];
  const before: Page = { ...empty, blocks: [media, network, old] };
  await save(empty, before).expect(200);

  const after: Page = {
    ...empty,
    blocks: [
      { ...network, services: [router, plex] },
      { ...media, services: [] },
    ],
  };
  await save(before, after).expect(200);

  expect(await getPage()).toEqual(after);
});

test("refuses a page edited while it changed elsewhere", async () => {
  const saved: Page = { ...empty, blocks: [group("Media", [service("Plex")])] };
  await save(empty, saved).expect(200);

  const refused = await save(empty, { ...empty, blocks: [group("Network")] }).expect(409);

  expect(refused.body).toEqual({ error: "page-changed" });
  expect(await getPage()).toEqual(saved);
});

const plex = service("Plex");
test.each([
  ["a Group too narrow", [group("Media", [], 2)]],
  ["a Group too wide", [group("Media", [], 13)]],
  ["a color that is not one", [{ ...group("Media"), background: { color: "red;" } }]],
  ["an opacity out of range", [{ ...group("Media"), serviceSurface: { opacityInPercent: 101 } }]],
  ["a Group without a name", [group("  ")]],
  ["a link that runs code", [group("Media", [service("Plex", { url: "javascript:alert(1)" })])]],
  ["a link that is not for the web", [group("Media", [service("Plex", { url: "ftp://nas" })])]],
  ["the same Service twice", [group("Media", [plex]), group("Network", [plex])]],
] as [string, object[]][])("refuses %s", async (_, blocks) => {
  await save(empty, { ...empty, blocks }).expect(400);
  expect(await getPage()).toEqual(empty);
});

const { parts } = defaultHeader;
test.each([
  ["without a menu", parts.map((part) => ({ ...part, isShown: part.kind !== "menu" }))],
  ["with a part missing", parts.slice(1)],
  ["with the same part twice", [...parts.slice(1), ...parts.slice(-1)]],
])("refuses a Header %s", async (_, parts) => {
  await save(empty, { ...empty, header: { ...defaultHeader, parts } }).expect(400);
  expect(await getPage()).toEqual(empty);
});

test("an icon stays while its Service uses it, and goes with it", async () => {
  const stored = await request(context.app)
    .post("/api/icons")
    .set("Cookie", cookie)
    .send({ name: "github" })
    .expect(201);
  const [imageId, onDarkImageId] = stored.body.imageIds;
  const withIcon: Page = {
    ...empty,
    blocks: [group("Code", [service("GitHub", { icon: { imageId, onDarkImageId } })])],
  };
  await save(empty, withIcon).expect(200);
  expect(await getPage()).toEqual(withIcon);

  // A change to the look deletes the images it replaces, and these are not among them.
  await request(context.app)
    .put("/api/custom-css")
    .set("Cookie", cookie)
    .send({ customCss: [] })
    .expect(200);
  await request(context.app).get(`/api/images/${imageId}`).expect(200);

  await save(withIcon, empty).expect(200);
  for (const id of [imageId, onDarkImageId]) {
    await request(context.app).get(`/api/images/${id}`).expect(404);
  }
});

test("refuses an icon that is not stored", async () => {
  const icon = { imageId: randomUUID(), onDarkImageId: null };
  await save(empty, { ...empty, blocks: [group("Media", [service("Plex", { icon })])] }).expect(
    404,
  );
  expect(await getPage()).toEqual(empty);
});

test("the page is closed to people who are not logged in", async () => {
  await request(context.app).get("/api/page").expect(401);
  await request(context.app).put("/api/page").send({ before: empty, after: empty }).expect(401);
});
