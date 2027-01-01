import { randomUUID } from "node:crypto";
import {
  defaultHeader,
  type FigureChoice,
  type Page,
  type Server,
  usualFigureChoices,
} from "@varanda/contract";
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

const send = (method: "get" | "put" | "post", path: string, body?: object) =>
  request(context.app)[method](`/api${path}`).set("Cookie", cookie).send(body);

const pageWith = (...blocks: Page["blocks"]): Page => ({
  width: "normal",
  header: defaultHeader,
  blocks,
});
const nas: Server = {
  kind: "server",
  id: randomUUID(),
  name: "NAS",
  url: "https://nas.local:8006",
  columns: 6,
  isCollapsible: false,
  surface: { color: "accent" },
  address: "http://nas:61208",
  username: "leo",
  password: { kind: "typed", text: "secret" },
  acceptsInvalidCertificate: true,
  figuresShownAs: "history",
  layout: "list",
  almostFullPercent: null,
  figureChoices: usualFigureChoices
    .map(
      (choice): FigureChoice =>
        choice.kind === "gpu"
          ? { ...choice, label: "Graphics", shownAs: "ring", hiddenDetails: ["model"] }
          : { ...choice, isShown: choice.kind !== "uptime" },
    )
    .toReversed(),
  disks: [{ id: "/rootfs", name: "System", isShown: false }],
  adapters: [{ id: "eth0", name: "Internet", isShown: true }],
};
const stored: Server = { ...nas, password: { kind: "stored" } };
const save = (before: Page, after: Page) => send("put", "/page", { before, after });

test("keeps a server among the Groups, and its password to itself", async () => {
  const group = (name: string): Page["blocks"][number] => ({
    kind: "group",
    id: randomUUID(),
    name,
    columns: 4,
    isCollapsible: false,
    background: null,
    hasNameBackground: true,
    serviceSurface: {},
    services: [],
  });
  const [media, network] = [group("Media"), group("Network")];

  const saved = await save(pageWith(), pageWith(media, nas, network)).expect(200);

  expect(saved.body).toEqual(pageWith(media, stored, network));
  expect((await send("get", "/page")).body).toEqual(saved.body);
  expect(context.logs()).not.toContain("secret");
});

test("the stored password outlives other changes, until it is removed", async () => {
  const figures = () => send("get", `/servers/${nas.id}/figures`).expect(200);
  await save(pageWith(), pageWith(nas)).expect(200);
  const renamed = { ...stored, name: "Storage" };
  await save(pageWith(stored), pageWith(renamed)).expect(200);
  expect((await figures()).body).toMatchObject({ state: "online" });

  const open: Server = { ...renamed, password: { kind: "none" } };
  await save(pageWith(renamed), pageWith(open)).expect(200);
  expect((await figures()).body).toMatchObject({ state: "unknown" });

  await save(pageWith(open), pageWith()).expect(200);
  await send("get", `/servers/${nas.id}/figures`).expect(404);
});

test("the stored password never goes to another address", async () => {
  await save(pageWith(), pageWith(nas)).expect(200);
  const moved = { ...stored, address: "http://elsewhere:61208" };

  await save(pageWith(stored), pageWith(moved)).expect(400);

  const { id, address, username, password, acceptsInvalidCertificate } = moved;
  const login = { id, username, password, acceptsInvalidCertificate };
  await send("post", "/server-tests", { ...login, address }).expect(400);
  const here = await send("post", "/server-tests", { ...login, address: nas.address }).expect(200);
  expect(here.body).toMatchObject({ isReachable: true });
});

test("a server can be tested before it is saved", async () => {
  const { id, address, username, acceptsInvalidCertificate } = nas;
  const tested = await send("post", "/server-tests", {
    id,
    address,
    username,
    acceptsInvalidCertificate,
    password: { kind: "typed", text: "wrong" },
  }).expect(200);
  expect(tested.body).toEqual({ isReachable: false, reason: "wrong-password" });
});

test("servers are closed to people who are not logged in", async () => {
  await request(context.app).get(`/api/servers/${nas.id}/figures`).expect(401);
  await request(context.app).post("/api/server-tests").send({}).expect(401);
});
