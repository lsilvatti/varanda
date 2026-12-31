import { createServer, type IncomingMessage, type RequestListener, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { SessionLogin } from "@varanda/contract";
import { pino } from "pino";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { LogInRequest } from "../integrations/ports.ts";
import { createIntegrationRoutes } from "./integration-routes.ts";
import { createSessionLogins } from "./session-logins.ts";

type Received = Pick<IncomingMessage, "method" | "url" | "headers"> & { body: string };

const servers: Server[] = [];
let received: Received[];
let logLines: string[];
let answer: RequestListener;
let address: string;
let logins: ReturnType<typeof createSessionLogins>;
let fetchAnswers: ReturnType<typeof createIntegrationRoutes>;

async function listen(handle: RequestListener) {
  const server = createServer(handle);
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

beforeEach(async () => {
  received = [];
  logLines = [];
  answer = (_request, response) => response.end("{}");
  address = await listen(async (request, response) => {
    const { method, url, headers } = request;
    received.push({ method, url, headers, body: (await request.toArray()).join("") });
    answer(request, response);
  });
  const logger = pino({ level: "trace" }, { write: (line) => logLines.push(line) });
  logins = createSessionLogins({ logger, timeoutInMilliseconds: 300 });
  fetchAnswers = createIntegrationRoutes({ logger, timeoutInMilliseconds: 300 });
});

afterEach(() => {
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    server.close();
  }
});

const answerWith = (status: number, body: unknown) => {
  answer = (_request, response) =>
    response
      .writeHead(status, { "Content-Type": "application/json" })
      .end(typeof body === "string" ? body : JSON.stringify(body));
};

const credentials = { email: "me@example.test", password: 'pass "é' };
const logIn = (login: SessionLogin, changes: Partial<LogInRequest> = {}) =>
  logins.logIn({ login, address, acceptsInvalidCertificate: false, credentials, ...changes });
const askWith = (login: SessionLogin, token: string | null) =>
  fetchAnswers({
    address,
    acceptsInvalidCertificate: false,
    routes: [{ name: "summary", path: "/api/summary" }],
    extraFields: {},
    key: { kind: "session", login, token },
  });
const failure = (reason: string) => ({ isSuccessful: false, reason });

const piHoleSession = (values: object = {}) => ({
  session: { valid: true, totp: false, sid: "vFA+EP4M=", csrf: "Ux8=", validity: 1800, ...values },
  took: 0.003,
});
const npmToken = { token: "eyJh.eyJz.c2ln_-", expires: "2030-01-02T00:00:00.000Z" };

test("Pi-hole gets only the password, and gives a session", async () => {
  answerWith(200, piHoleSession());

  expect(await logIn("pi-hole", { address: `${address}/pihole/` })).toEqual({
    isSuccessful: true,
    token: "vFA+EP4M=",
  });

  expect(received).toMatchObject([{ method: "POST", url: "/pihole/api/auth" }]);
  expect(received[0]?.headers["content-type"]).toBe("application/json");
  expect(JSON.parse(received[0]?.body ?? "")).toEqual({ password: 'pass "é' });
});

test("a Pi-hole without a password lets anybody in, and there is nothing to end", async () => {
  answerWith(200, piHoleSession({ sid: null, validity: -1 }));
  expect(await logIn("pi-hole")).toEqual({ isSuccessful: true, token: null });

  await askWith("pi-hole", null);
  expect(received[1]?.headers).not.toHaveProperty("x-ftl-sid");

  await logins.logOut({
    login: "pi-hole",
    address,
    acceptsInvalidCertificate: false,
    token: null,
  });
  expect(received).toHaveLength(2);
});

test("Nginx Proxy Manager gets the email and the password, and gives a token", async () => {
  answerWith(200, npmToken);

  expect(await logIn("nginx-proxy-manager")).toEqual({ isSuccessful: true, token: npmToken.token });

  expect(received).toMatchObject([{ method: "POST", url: "/api/tokens" }]);
  expect(JSON.parse(received[0]?.body ?? "")).toEqual({
    identity: "me@example.test",
    secret: 'pass "é',
  });
});

test("the token goes where each program reads it", async () => {
  expect(await askWith("pi-hole", "vFA+EP4M=")).toMatchObject({ isSuccessful: true });
  expect(await askWith("nginx-proxy-manager", "a.b.c")).toMatchObject({ isSuccessful: true });

  expect(received).toMatchObject([
    { method: "GET", url: "/api/summary", headers: { "x-ftl-sid": "vFA+EP4M=" } },
    { method: "GET", url: "/api/summary", headers: { authorization: "Bearer a.b.c" } },
  ]);
});

test.each<[SessionLogin, number, string]>([
  ["pi-hole", 401, "wrong-key"],
  ["pi-hole", 403, "wrong-key"],
  ["pi-hole", 400, "route-refused"],
  ["nginx-proxy-manager", 401, "wrong-key"],
  ["nginx-proxy-manager", 403, "wrong-key"],
  // What it says of a token that expired, since version 2.13.
  ["nginx-proxy-manager", 400, "wrong-key"],
  ["nginx-proxy-manager", 404, "route-refused"],
])("a token that %s answers with %i is %s", async (login, status, reason) => {
  answerWith(status, {});
  expect(await askWith(login, "token")).toEqual(failure(reason));
});

test("only a 500 of Nginx Proxy Manager can also be a refused token", async () => {
  // What it says of a token that it did not sign itself.
  answerWith(500, { error: { code: 500, message: "Internal Error" } });
  expect(await askWith("nginx-proxy-manager", "token")).toEqual({
    ...failure("unreachable"),
    canBeRefusal: true,
  });
  expect(await askWith("pi-hole", "token")).toEqual(failure("unreachable"));

  // Of a proxy, when nothing answers behind it.
  for (const status of [502, 503, 504]) {
    answerWith(status, {});
    expect(await askWith("nginx-proxy-manager", "token")).toEqual(failure("unreachable"));
  }
});

test.each<[SessionLogin, number, unknown, string]>([
  ["pi-hole", 401, { session: { valid: false, sid: null } }, "wrong-key"],
  // A second factor, which nobody is there to type.
  ["pi-hole", 400, { error: { key: "bad_request" } }, "wrong-key"],
  // Too many sessions are open, or too many passwords were tried.
  ["pi-hole", 429, { error: { key: "api_seats_exceeded" } }, "busy"],
  ["pi-hole", 404, {}, "route-refused"],
  ["pi-hole", 500, {}, "unreachable"],
  ["pi-hole", 302, {}, "unreachable"],
  ["pi-hole", 200, "<!doctype html>", "not-json"],
  ["pi-hole", 200, "nothing", "not-json"],
  ["pi-hole", 200, {}, "answer-changed"],
  ["pi-hole", 200, piHoleSession({ sid: "one\r\nHost: evil.test" }), "answer-changed"],
  ["pi-hole", 200, piHoleSession({ sid: "" }), "answer-changed"],
  ["pi-hole", 200, piHoleSession({ valid: false, sid: null }), "wrong-key"],
  ["nginx-proxy-manager", 400, { error: { code: 400 } }, "wrong-key"],
  ["nginx-proxy-manager", 401, { error: { code: 401 } }, "wrong-key"],
  ["nginx-proxy-manager", 429, {}, "busy"],
  ["nginx-proxy-manager", 200, { requires_2fa: true, challenge_token: "a.b.c" }, "wrong-key"],
  ["nginx-proxy-manager", 200, { token: 1 }, "answer-changed"],
])("a login that %s answers with %i %j is %s", async (login, status, body, reason) => {
  answerWith(status, body);
  expect(await logIn(login)).toEqual(failure(reason));
});

test("a login goes nowhere else, and does not wait forever", async () => {
  let askedElsewhere = 0;
  const other = await listen((_request, response) => {
    askedElsewhere++;
    response.end("{}");
  });
  answer = (_request, response) => response.writeHead(307, { Location: `${other}/` }).end();
  expect(await logIn("pi-hole")).toEqual(failure("unreachable"));
  expect(askedElsewhere).toBe(0);

  answer = () => {};
  expect(await logIn("pi-hole")).toEqual(failure("unreachable"));
  expect(await logIn("pi-hole", { address: "http://127.0.0.1:1" })).toEqual(failure("unreachable"));
});

test("only Pi-hole is told that a session ended, and what it answers does not matter", async () => {
  const session = { address, acceptsInvalidCertificate: false, token: "vFA+EP4M=" };
  await logins.logOut({ ...session, login: "nginx-proxy-manager" });
  expect(received).toEqual([]);

  answer = (_request, response) => response.writeHead(204).end();
  await logins.logOut({ ...session, login: "pi-hole" });
  expect(received).toMatchObject([
    { method: "DELETE", url: "/api/auth", headers: { "x-ftl-sid": "vFA+EP4M=" }, body: "" },
  ]);

  answerWith(401, {});
  await logins.logOut({ ...session, login: "pi-hole" });
  answer = () => {};
  await logins.logOut({ ...session, login: "pi-hole" });
  await logins.logOut({ ...session, login: "pi-hole", address: "http://127.0.0.1:1" });
});

test("a log says that a login failed and why, and nothing that is private", async () => {
  const secrets = {
    address: `${address}/private-path`,
    credentials: { email: "private@example.test", password: "private-password" },
  };
  for (const login of ["pi-hole", "nginx-proxy-manager"] as const) {
    answerWith(200, login === "pi-hole" ? piHoleSession({ sid: "private-token" }) : npmToken);
    expect(await logIn(login, secrets)).toMatchObject({ isSuccessful: true });
    for (const status of [200, 401, 429, 500]) {
      answerWith(status, { private: "private-answer" });
      await logIn(login, secrets);
      await askWith(login, "private-token");
    }
    await logIn(login, { ...secrets, address: "http://private-host.invalid" });
    await logins.logOut({
      login,
      address: secrets.address,
      acceptsInvalidCertificate: false,
      token: "private-token",
    });
  }

  const log = logLines.join("");
  expect(log).not.toMatch(/private|example\.test|127\.0\.0\.1|eyJh|Bearer/i);
  expect(logLines.map((line) => JSON.parse(line))).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ route: "/api/auth", reason: "wrong-key", statusCode: 401 }),
      expect.objectContaining({ route: "/api/tokens", reason: "busy", statusCode: 429 }),
    ]),
  );
});
