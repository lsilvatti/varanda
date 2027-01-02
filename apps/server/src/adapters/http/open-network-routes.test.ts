import { defaultHeader, editingHeader } from "@varanda/contract";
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

const loggedIn = (method: "get" | "put" | "delete", path: string, body?: object) =>
  request(context.app)[method](`/api${path}`).set("Cookie", cookie).send(body);
const withoutLogin = (method: "get" | "put" | "delete", path: string, body?: object) =>
  request(context.app)[method](`/api${path}`).send(body);

/** Where the requests of the tests come from. */
const home = "127.0.0.0/8";
const customJavaScript = [{ name: "Clock", content: "start()" }];

const setNetworks = async (openNetworks: string[], trustedProxies: string[] = []) => {
  const { body } = await loggedIn("get", "/settings");
  const settings = { ...body, customJavaScript, openNetworks, trustedProxies };
  await loggedIn("put", "/settings", settings).expect(200);
};

const paths = ["/page", "/settings", "/statuses", "/integrations"];

test("everything requires login until the network is open, and again when it no longer is", async () => {
  for (const path of paths) await withoutLogin("get", path).expect(401);

  await setNetworks([home]);

  for (const path of paths) await withoutLogin("get", path).expect(200);
  expect((await withoutLogin("get", "/access")).body).toEqual({
    state: "administrator",
    canLogOut: false,
  });

  await setNetworks([]);

  for (const path of paths) await withoutLogin("get", path).expect(401);
  expect((await withoutLogin("get", "/access")).body).toEqual({
    state: "logged-out",
    canLogOut: false,
  });
});

test("an Open Network spares the login, and never the Editing Password", async () => {
  await setNetworks([home]);
  const { body: settings } = await withoutLogin("get", "/settings").expect(200);
  const before = { width: "normal", header: defaultHeader, blocks: [] };
  const change = { before, after: { ...before, width: "wide" } };

  const refused = await withoutLogin("put", "/page", change).expect(403);
  expect(refused.body).toEqual({ error: "editing-locked" });
  await withoutLogin("put", "/settings", { ...settings, openNetworks: [] }).expect(403);

  const { body } = await request(context.app)
    .post("/api/editing")
    .send({ password: "any password" })
    .expect(201);
  await withoutLogin("put", "/page", change).set(editingHeader, body.token).expect(200);
});

test("an Open Network does not replace the setup", async () => {
  const fresh = createTestApp();
  try {
    const { body: settings } = await loggedIn("get", "/settings");
    await fresh.storage.settingsStore.save({ ...settings, openNetworks: [home] });

    const access = await request(fresh.app).get("/api/access").expect(200);
    expect(access.body).toEqual({ state: "needs-setup", canLogOut: false });
    await request(fresh.app).get("/api/page").expect(401);
  } finally {
    fresh.dispose();
  }
});

test("through a proxy, only a trusted one skips the login, and never for the internet", async () => {
  const through = (headers: Record<string, string>) => withoutLogin("get", "/page").set(headers);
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
  await withoutLogin("get", "/page").expect(401);
});

test("a name of another site requires login, even from an Open Network", async () => {
  await setNetworks([home]);
  await withoutLogin("get", "/page").set("Host", "evil.example.com").expect(401);
});

test("tells the Administrator how it sees them, and refuses networks of the internet", async () => {
  const visit = await loggedIn("get", "/visit").expect(200);
  expect(visit.body).toEqual({ address: "127.0.0.1", verdict: "not-listed", suggestion: home });

  const { body } = await loggedIn("get", "/settings");
  const refused = await loggedIn("put", "/settings", { ...body, openNetworks: ["0.0.0.0/0"] });
  expect(refused.body).toEqual({ error: "network-not-private" });
});

test("only whoever needed a login can log out", async () => {
  const canLogOut = async () => (await loggedIn("get", "/access")).body.canLogOut;
  expect(await canLogOut()).toBe(true);

  await setNetworks([home]);

  expect(await canLogOut()).toBe(false);
});

test("a session that ended makes no difference on an Open Network", async () => {
  await setNetworks([home]);
  context.passTime(31 * 24 * 60 * 60 * 1000);

  await loggedIn("get", "/page").expect(200);

  const access = await loggedIn("get", "/access").expect(200);
  expect(access.body.state).toBe("administrator");
  expect(String(access.get("Set-Cookie"))).toMatch(/varanda_session=;/);
});

test("other sites can neither send changes nor show Varanda inside them", async () => {
  await setNetworks([home]);

  await request(context.app)
    .put("/api/custom-css")
    .type("text/plain")
    .send(JSON.stringify({ customCss: [] }))
    .expect(400);
  const answer = await request(context.app).get("/").expect(200);
  expect(answer.get("Content-Security-Policy")).toBe("frame-ancestors 'self'");
});

test("search engines are asked to leave it out", async () => {
  expect((await request(context.app).get("/")).get("X-Robots-Tag")).toBe("noindex");
});
