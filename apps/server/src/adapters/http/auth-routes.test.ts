import request from "supertest";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { createTestApp } from "../../test-app.ts";

const password = "correct horse battery";
const day = 24 * 60 * 60 * 1000;

let context: ReturnType<typeof createTestApp>;

beforeEach(() => {
  context = createTestApp();
});

afterEach(() => {
  context.dispose();
});

const setUp = (body: object = { setupCode: context.setupCode, password }) =>
  request(context.app).post("/api/setup").send(body);

const logIn = (attempt = password) =>
  request(context.app).post("/api/session").send({ password: attempt });

const cookieOf = (response: request.Response) =>
  String(response.get("Set-Cookie")?.[0]).split(";")[0] ?? "";

async function accessWith(cookie = "") {
  const response = await request(context.app).get("/api/access").set("Cookie", cookie).expect(200);
  return response.body.state;
}

describe("setup", () => {
  test("creates the password and logs the Administrator in", async () => {
    expect(await accessWith()).toBe("needs-setup");

    const response = await setUp().expect(201);

    expect(await accessWith(cookieOf(response))).toBe("administrator");
    expect(await accessWith()).toBe("logged-out");
  });

  test("accepts the Setup Code however it is typed", async () => {
    await setUp({ setupCode: " abcdefgh jkmn ", password }).expect(201);
  });

  test("rejects a wrong Setup Code", async () => {
    const response = await setUp({ setupCode: "AAAA-AAAA-AAAA", password }).expect(403);
    expect(response.body).toEqual({ error: "wrong-setup-code" });
    expect(await accessWith()).toBe("needs-setup");
  });

  test("rejects a short password", async () => {
    await setUp({ setupCode: context.setupCode, password: "short" }).expect(400);
    expect(await accessWith()).toBe("needs-setup");
  });

  test("succeeds only once, even when requests race", async () => {
    const responses = await Promise.all([setUp(), setUp()]);
    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);

    await setUp().expect(409);
  });
});

describe("login", () => {
  beforeEach(async () => {
    await setUp().expect(201);
  });

  test("requires the right password", async () => {
    const wrong = await logIn("wrong password").expect(401);
    expect(wrong.body).toEqual({ error: "wrong-password" });
    expect(wrong.get("Set-Cookie")).toBeUndefined();

    const right = await logIn().expect(200);
    expect(await accessWith(cookieOf(right))).toBe("administrator");
  });

  test("pauses after too many attempts, then allows them again", async () => {
    for (let attempt = 0; attempt < 10; attempt++) await logIn("wrong password").expect(401);

    const blocked = await logIn().expect(429);
    expect(blocked.body).toEqual({ error: "too-many-attempts" });
    expect(Number(blocked.get("Retry-After"))).toBeGreaterThan(0);

    context.passTime(60_000);
    await logIn().expect(200);
  });

  test("attempts from the internet do not use up those of the network at home", async () => {
    const fromInternet = (address: string) =>
      logIn("wrong password").set({ "CF-Connecting-IP": address, "X-Forwarded-For": address });
    for (let attempt = 0; attempt < 10; attempt++) {
      await fromInternet(`203.0.113.${attempt}`).expect(401);
    }

    await fromInternet("203.0.113.99").expect(429);
    await logIn().expect(200);
    // Logging in at home gives nothing back to them.
    await fromInternet("203.0.113.99").expect(429);
  });

  test("protects the cookie, and requires HTTPS for it when the proxy uses HTTPS", async () => {
    const plain = String((await logIn()).get("Set-Cookie"));
    expect(plain).toMatch(/HttpOnly/);
    expect(plain).toMatch(/SameSite=Strict/);
    expect(plain).not.toMatch(/Secure/);

    const proxied = await logIn().set("X-Forwarded-Proto", "https");
    expect(String(proxied.get("Set-Cookie"))).toMatch(/Secure/);
  });
});

describe("session", () => {
  let cookie: string;

  beforeEach(async () => {
    cookie = cookieOf(await setUp().expect(201));
  });

  test("ends on the server when logging out", async () => {
    await request(context.app).delete("/api/session").set("Cookie", cookie).expect(200);
    expect(await accessWith(cookie)).toBe("logged-out");
  });

  test("ends after 30 days without use", async () => {
    context.passTime(31 * day);
    expect(await accessWith(cookie)).toBe("logged-out");
  });

  test("lasts longer when used, but never more than 90 days", async () => {
    for (const _visit of [25, 50, 75]) {
      context.passTime(25 * day);
      expect(await accessWith(cookie)).toBe("administrator");
    }
    context.passTime(16 * day);
    expect(await accessWith(cookie)).toBe("logged-out");
  });
});

test("resetting the password replaces it and ends every session", async () => {
  expect(await context.resetPassword("a brand new password")).toBe(false);
  const cookie = cookieOf(await setUp().expect(201));

  expect(await context.resetPassword("a brand new password")).toBe(true);

  expect(await accessWith(cookie)).toBe("logged-out");
  await logIn().expect(401);
  await logIn("a brand new password").expect(200);
});

describe("protection by default", () => {
  test("API routes require login unless declared public", async () => {
    const cookie = cookieOf(await setUp().expect(201));

    const loggedOut = await request(context.app).get("/api/unknown").expect(401);
    expect(loggedOut.body).toEqual({ error: "not-logged-in" });

    // And so does the Editing Password.
    await request(context.app).get("/api/unknown").set("Cookie", cookie).expect(403);
  });

  test("refuses the body types that other sites can send without permission", async () => {
    await request(context.app)
      .post("/api/setup")
      .type("text/plain")
      .send(JSON.stringify({ setupCode: context.setupCode, password }))
      .expect(400);
  });

  test("keeps passwords and Setup Codes out of the logs, even in malformed requests", async () => {
    await setUp({ setupCode: "AAAA-AAAA-AAAA", password });
    await request(context.app)
      .post("/api/setup")
      .type("json")
      .send(`{"password":"${password}",`)
      .expect(400);

    expect(context.logs()).not.toContain(password);
    expect(context.logs()).not.toContain("AAAA-AAAA-AAAA");
  });
});
