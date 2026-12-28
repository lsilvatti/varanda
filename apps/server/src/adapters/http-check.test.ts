import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer, type RequestListener, type Server } from "node:http";
import { createServer as createSecureServer } from "node:https";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { createHttpCheck } from "./http-check.ts";

const runCheck = createHttpCheck({ timeoutInMilliseconds: 300 });
const servers: Server[] = [];

afterEach(() => {
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    server.close();
  }
});

async function listen(server: Server, protocol = "http") {
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return `${protocol}://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const answering =
  (status: number, headers = {}): RequestListener =>
  (_request, response) =>
    response.writeHead(status, headers).end();

const check = (address: string, acceptsInvalidCertificate = false) =>
  runCheck({ address, acceptsInvalidCertificate });

test.each([
  [200, true],
  [401, true],
  [404, true],
  [500, false],
  [503, false],
])("an answer with status %i means reachable: %s", async (status, isReachable) => {
  const address = await listen(createServer(answering(status)));
  expect(await check(address)).toMatchObject({ isReachable });
});

test("a redirect counts as an answer, wherever it leads", async () => {
  const address = await listen(createServer(answering(302, { Location: "http://127.0.0.1:1/" })));
  expect(await check(address)).toEqual({
    isReachable: true,
    latencyInMilliseconds: expect.any(Number),
  });
});

test("a refused connection and a server that never answers are unreachable", async () => {
  const silent = await listen(createServer(() => {}));
  expect(await check("http://127.0.0.1:1")).toEqual({ isReachable: false });
  expect(await check(silent)).toEqual({ isReachable: false });
});

test("a self-signed certificate is reachable only when accepted", async () => {
  const directory = mkdtempSync(join(tmpdir(), "varanda-certificate-"));
  const [key, cert] = [join(directory, "key.pem"), join(directory, "cert.pem")];
  execFileSync(
    "openssl",
    ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-subj", "/CN=nas"].concat([
      "-keyout",
      key,
      "-out",
      cert,
    ]),
    { stdio: "ignore" },
  );
  const options = { key: readFileSync(key), cert: readFileSync(cert) };
  rmSync(directory, { recursive: true });
  const address = await listen(createSecureServer(options, answering(200)), "https");

  expect(await check(address)).toEqual({ isReachable: false });
  expect(await check(address, true)).toMatchObject({ isReachable: true });
});
