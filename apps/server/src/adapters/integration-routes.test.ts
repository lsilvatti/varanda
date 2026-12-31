import { createServer, type IncomingMessage, type RequestListener, type Server } from "node:http";
import { createServer as createSecureServer } from "node:https";
import type { AddressInfo } from "node:net";
import { pino } from "pino";
import { afterEach, beforeEach, expect, test } from "vitest";
import { maximumAnswerBytes, type Question } from "../integrations/ports.ts";
import { createIntegrationRoutes } from "./integration-routes.ts";
import { createSelfSignedCertificate } from "./test-certificate.ts";

const servers: Server[] = [];
let received: IncomingMessage[];
let logLines: string[];
let answer: RequestListener;
let address: string;
let fetchAnswers: ReturnType<typeof createIntegrationRoutes>;

async function listen(server: Server, protocol = "http") {
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return `${protocol}://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

beforeEach(async () => {
  received = [];
  logLines = [];
  answer = (_request, response) => response.end("{}");
  address = await listen(
    createServer((request, response) => {
      received.push(request);
      answer(request, response);
    }),
  );
  const logger = pino({ level: "trace" }, { write: (line) => logLines.push(line) });
  fetchAnswers = createIntegrationRoutes({ logger, timeoutInMilliseconds: 300 });
});

afterEach(() => {
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    server.close();
  }
});

const route = (path: string, name = "status") => ({ name, path });
const headerKey = (text: string) =>
  ({ kind: "header", name: "Authorization", pattern: "Bearer {key}", text }) as const;
const queryKey = (text: string) => ({ kind: "query", name: "apikey", text }) as const;

const ask = (changes: Partial<Question> = {}) =>
  fetchAnswers({
    address,
    acceptsInvalidCertificate: false,
    routes: [route("/api/status")],
    extraFields: {},
    key: { kind: "none" },
    ...changes,
  });

const failure = (reason: string) => ({ isSuccessful: false, reason });
const askedPaths = () => received.map(({ url }) => url);

test("asks every route with GET and gives the answers by their names", async () => {
  answer = (request, response) => response.end(JSON.stringify({ path: request.url }));
  const routes = [route("/queue", "queue"), route("/series?sort=name", "series")];
  expect(await ask({ address: `${address}/sonarr/`, routes })).toEqual({
    isSuccessful: true,
    answers: {
      queue: '{"path":"/sonarr/queue"}',
      series: '{"path":"/sonarr/series?sort=name"}',
    },
  });
  expect(received.map(({ method }) => method)).toEqual(["GET", "GET"]);
  expect(received[0]?.headers).toMatchObject({ accept: "application/json" });
  expect(received[0]?.headers.authorization).toBeUndefined();
});

test("a key in a header follows its pattern, exactly as it was typed", async () => {
  await ask({ key: headerKey("a$&{key}b") });
  expect(received[0]?.headers.authorization).toBe("Bearer a$&{key}b");
  expect(received[0]?.url).toBe("/api/status");
});

test("a key in the query joins whatever the route already asks", async () => {
  const routes = [route("/a", "a"), route("/b?page=1", "b"), route("/c?", "c")];
  await ask({ address: `${address}/sonarr`, routes, key: queryKey("a&b=c #é") });
  const key = "apikey=a%26b%3Dc%20%23%C3%A9";
  expect(askedPaths()).toEqual([`/sonarr/a?${key}`, `/sonarr/b?page=1&${key}`, `/sonarr/c?${key}`]);
});

test("extra fields fill in the routes", async () => {
  await ask({ routes: [route("/environments/{id}/docker")], extraFields: { id: "my home" } });
  expect(askedPaths()).toEqual(["/environments/my%20home/docker"]);
});

test("nothing is asked when an extra field is missing or leads somewhere else", async () => {
  const routes = [route("/status"), route("/environments/{id}/docker", "docker")];
  const key = headerKey("secret");
  expect(await ask({ routes, key })).toEqual(failure("missing-extra-field"));
  for (const id of ["../", "@evil.test", "//"])
    expect(await ask({ routes, key, extraFields: { id } })).toEqual(failure("wrong-extra-field"));
  expect(received).toEqual([]);
});

test.each([301, 302, 303, 307, 308])("a redirect with %i is never followed", async (status) => {
  const other: IncomingMessage[] = [];
  const elsewhere = await listen(
    createServer((request, response) => {
      other.push(request);
      response.end("{}");
    }),
  );
  for (const location of [`${elsewhere}/`, "/login"]) {
    answer = (_request, response) =>
      response.writeHead(status, { Location: location }).end('{"looks":"fine"}');
    expect(await ask({ key: headerKey("secret") })).toEqual(failure("unreachable"));
  }
  expect(other).toEqual([]);
  expect(askedPaths()).toEqual(["/api/status", "/api/status"]);
});

test.each([
  [401, "wrong-key"],
  [403, "wrong-key"],
  [400, "route-refused"],
  [404, "route-refused"],
  [408, "busy"],
  [429, "busy"],
  [499, "route-refused"],
  [500, "unreachable"],
  [503, "unreachable"],
])("an answer with status %i is no answer: %s", async (status, reason) => {
  answer = (_request, response) => response.writeHead(status).end("{}");
  expect(await ask()).toEqual(failure(reason));
});

test("one route that fails fails them all, and a refused key is only tried once", async () => {
  const routes = [route("/one", "one"), route("/two", "two"), route("/three", "three")];
  answer = (request, response) =>
    response.writeHead(request.url === "/two" ? 401 : 200).end('{"works":true}');
  expect(await ask({ routes })).toEqual(failure("wrong-key"));
  expect(askedPaths()).toEqual(["/one", "/two"]);
});

test("a server that refuses, stays silent or stops halfway is unreachable", async () => {
  expect(await ask({ address: "http://127.0.0.1:1" })).toEqual(failure("unreachable"));
  answer = () => {};
  expect(await ask()).toEqual(failure("unreachable"));
  answer = (_request, response) => void response.write('{"never":');
  expect(await ask()).toEqual(failure("unreachable"));
  answer = (_request, response) => {
    response.write('{"cut":');
    setTimeout(() => response.destroy(), 20);
  };
  expect(await ask()).toEqual(failure("unreachable"));
});

test("a self-signed certificate is asked only when accepted", async () => {
  const secure = await listen(
    createSecureServer(createSelfSignedCertificate(), (_request, response) => response.end("{}")),
    "https",
  );
  expect(await ask({ address: secure })).toEqual(failure("invalid-certificate"));
  expect(await ask({ address: secure, acceptsInvalidCertificate: true })).toMatchObject({
    isSuccessful: true,
  });
});

test("a page, such as the login of a proxy, is not JSON whatever it says of itself", async () => {
  for (const type of ["text/html", "application/json"]) {
    answer = (_request, response) =>
      response
        .writeHead(200, { "Content-Type": type })
        .end("\ufeff\n <!doctype html><title>Log in</title>");
    expect(await ask()).toEqual(failure("not-json"));
  }
});

test("JSON is accepted whatever type it is said to be", async () => {
  answer = (_request, response) =>
    response.writeHead(200, { "Content-Type": "text/plain" }).end('\ufeff{"name":"é"}');
  expect(await ask()).toEqual({ isSuccessful: true, answers: { status: '{"name":"é"}' } });
});

test("an answer may have up to 10 MB, and the rest is not even downloaded", async () => {
  // A busy machine may need longer than the other tests allow.
  fetchAnswers = createIntegrationRoutes({ logger: pino({ enabled: false }) });
  answer = (_request, response) => response.end(`"${"a".repeat(maximumAnswerBytes - 2)}"`);
  expect(await ask()).toMatchObject({ isSuccessful: true });

  answer = (_request, response) => response.end(`"${"a".repeat(maximumAnswerBytes - 1)}"`);
  expect(await ask()).toEqual(failure("answer-too-large"));

  // Without an end, only stopping halfway can answer in time.
  answer = (_request, response) => {
    const send = () => {
      while (!response.destroyed && response.write("a".repeat(1_000_000)));
    };
    response.on("drain", send);
    send();
  };
  expect(await ask()).toEqual(failure("answer-too-large"));
});

test("a key that cannot be sent at all is refused without asking", async () => {
  expect(await ask({ key: headerKey("one\r\nHost: evil.test") })).toEqual(failure("wrong-key"));
  expect(await ask({ key: headerKey("ключ") })).toEqual(failure("wrong-key"));
  expect(await ask({ key: queryKey("\ud800") })).toEqual(failure("wrong-key"));
  expect(received).toEqual([]);
});

test("a log says which route failed and why, and nothing that is private", async () => {
  const routes = [route("/environments/{id}/docker?token=in-the-route")];
  const extraFields = { id: "private-field" };
  const askWith = (key: Question["key"], changes: Partial<Question> = {}) =>
    ask({ address: `${address}/private-path`, routes, extraFields, key, ...changes });
  const secrets = [headerKey("private-key"), queryKey("private-key")];

  for (const key of secrets) {
    for (const status of [200, 302, 401, 500]) {
      answer = (_request, response) =>
        response
          .writeHead(status, { Location: "/private-place", "Set-Cookie": "private-cookie=1" })
          .end("<p>private-answer</p>");
      await askWith(key);
    }
    answer = () => {};
    await askWith(key);
    await askWith(key, { address: "http://private-user:private-password@127.0.0.1:1" });
    await askWith(key, { extraFields: { id: "../private-field" } });
    await askWith(key, { address: "http://private-host.invalid" });
  }
  await askWith(headerKey("private-key\n"));
  await askWith(queryKey("private-key\ud800"));

  expect(logLines).toHaveLength(18);
  const log = logLines.join("");
  expect(log).not.toMatch(/private|token|in-the-route|127\.0\.0\.1|apikey|Bearer|\?/i);
  expect(JSON.parse(logLines[2] ?? "")).toMatchObject({
    route: "/environments/{id}/docker",
    reason: "wrong-key",
    statusCode: 401,
  });
  expect(JSON.parse(logLines[5] ?? "")).toMatchObject({
    reason: "unreachable",
    code: "ECONNREFUSED",
  });
});

test("what works is not logged", async () => {
  await ask({ key: queryKey("private-key") });
  expect(logLines).toEqual([]);
});
