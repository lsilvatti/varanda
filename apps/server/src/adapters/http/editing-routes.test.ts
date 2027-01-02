import { defaultHeader, editingHeader } from "@varanda/contract";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { createTestApp } from "../../test-app.ts";

let context: ReturnType<typeof createTestApp>;
let cookie: string;
/** Of the login, which editing asks for until there is another. */
const loginPassword = "any password";
const ownPassword = "another password";

beforeEach(async () => {
  context = createTestApp();
  cookie = await context.logIn();
});

afterEach(() => context.dispose());

type Method = "get" | "post" | "put" | "delete";
/** Logged in, with editing locked unless there is a token. */
const send = (method: Method, path: string, body?: object, token = "") =>
  request(context.lockedApp)
    [method](`/api${path}`)
    .set("Cookie", cookie)
    .set(editingHeader, token)
    .send(body);

const unlock = async (password = loginPassword) =>
  (await send("post", "/editing", { password }).expect(201)).body.token as string;

const before = { width: "normal", header: defaultHeader, blocks: [] };
const change = { before, after: { ...before, width: "wide" } };

describe("unlocking", () => {
  test("whoever logged in sees the Page, and changes it only after the password", async () => {
    await send("get", "/page").expect(200);
    await send("put", "/page", change).expect(403, { error: "editing-locked" });

    const token = await unlock();

    await send("put", "/page", change, token).expect(200);
    // For that browser alone.
    await send("put", "/page", change).expect(403);
  });

  test("requires the login first", async () => {
    await request(context.lockedApp)
      .post("/api/editing")
      .send({ password: loginPassword })
      .expect(401, { error: "not-logged-in" });
  });

  test.each<[Method, string]>([
    ["put", "/settings"],
    ["get", "/visit"],
    ["get", "/export"],
    ["post", "/import"],
    ["get", "/editing"],
    ["put", "/editing/password"],
    ["put", "/custom-css"],
    ["put", "/theme-choice"],
    ["post", "/images"],
    ["post", "/integrations"],
    ["post", "/integration-tests"],
    ["post", "/server-tests"],
    ["get", "/cities?search=Santos&language=en"],
    ["get", "/icons?search=plex"],
    ["get", "/something-new"],
  ])("is needed to %s %s", async (method, path) => {
    await send(method, path, method === "get" ? undefined : {}).expect(403, {
      error: "editing-locked",
    });
  });

  test("ends when it is locked again, without ending the login", async () => {
    const token = await unlock();
    await send("delete", "/editing", undefined, token).expect(200);

    await send("put", "/page", change, token).expect(403);
    await send("get", "/page").expect(200);
  });

  test("pauses after too many wrong passwords, apart from the login", async () => {
    for (let attempt = 0; attempt < 10; attempt++) {
      await send("post", "/editing", { password: "wrong" }).expect(401);
    }
    await send("post", "/editing", { password: loginPassword }).expect(429);
    await send("post", "/session", { password: loginPassword }).expect(200);

    context.passTime(60_000);
    await unlock();
  });
});

describe("the Editing Password", () => {
  const changePassword = (token: string, currentPassword: string, newPassword: string | null) =>
    send("put", "/editing/password", { currentPassword, newPassword }, token);

  test("is that of the login until the Administrator chooses another", async () => {
    const [token, elsewhere] = [await unlock(), await unlock()];
    expect((await send("get", "/editing", undefined, token)).body).toEqual({
      hasOwnPassword: false,
    });

    const changed = await changePassword(token, loginPassword, ownPassword).expect(200);

    // Every browser is locked, except the one that changed it.
    for (const old of [token, elsewhere]) await send("put", "/page", change, old).expect(403);
    expect((await send("get", "/editing", undefined, changed.body.token)).body).toEqual({
      hasOwnPassword: true,
    });
    await send("post", "/editing", { password: loginPassword }).expect(401);
    await unlock(ownPassword);
    // The login keeps its own.
    await send("post", "/session", { password: ownPassword }).expect(401);
    await send("post", "/session", { password: loginPassword }).expect(200);
  });

  test("changes only with the current one, also while unlocked", async () => {
    const token = await unlock();
    await changePassword(token, "wrong", ownPassword).expect(401, { error: "wrong-password" });
    await changePassword(token, loginPassword, "short").expect(400);
    await unlock();
  });

  test("can be that of the login again", async () => {
    const { body } = await changePassword(await unlock(), loginPassword, ownPassword);

    await changePassword(body.token, loginPassword, null).expect(401);
    await changePassword(body.token, ownPassword, null).expect(200);

    await unlock(loginPassword);
  });

  test("is replaced with the login's when that is reset", async () => {
    const { body } = await changePassword(await unlock(), loginPassword, ownPassword).expect(200);

    await context.resetPassword("a brand new password");

    const session = await send("post", "/session", { password: "a brand new password" });
    cookie = String(session.get("Set-Cookie")?.[0]).split(";")[0] ?? "";
    await send("put", "/page", change, body.token).expect(403);
    await unlock("a brand new password");
  });

  test("stays out of the logs and the Export", async () => {
    const { body } = await changePassword(await unlock(), loginPassword, ownPassword);
    const file = await send("get", "/export", undefined, body.token).expect(200);

    expect(file.text).not.toContain(ownPassword);
    expect(context.logs()).not.toContain(ownPassword);
    expect(context.logs()).not.toContain(body.token);
  });
});
