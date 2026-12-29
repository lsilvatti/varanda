import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { IconSource } from "../icons/ports.ts";
import { createDashboardIcons } from "./dashboard-icons.ts";

const files: Record<string, string> = {
  "/metadata.json": JSON.stringify({
    jellyfin: { base: "svg", aliases: ["Media"], categories: [], update: {} },
    github: { base: "svg", aliases: [], colors: { light: "github-light", dark: "github" } },
    kuma: { base: "png", aliases: [], colors: { dark: "kuma-dark" } },
    "../secret": { base: "svg", aliases: [] },
    future: { base: "avif" },
  }),
  "/svg/jellyfin.svg": "<svg/>",
};

let server: Server;
let source: IconSource;

beforeEach(async () => {
  server = createServer((request, response) => {
    const content = files[request.url ?? ""];
    response.writeHead(content ? 200 : 404).end(content);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  source = createDashboardIcons({ address: `http://127.0.0.1:${port}` });
});

afterEach(() => new Promise((resolve) => server.close(resolve)));

test("reads the list, leaving out what it does not understand", async () => {
  expect(await source.list()).toEqual([
    { name: "jellyfin", aliases: ["Media"], files: ["svg/jellyfin.svg"] },
    { name: "github", aliases: [], files: ["svg/github-light.svg", "svg/github.svg"] },
    { name: "kuma", aliases: [], files: ["png/kuma.png", "png/kuma-dark.png"] },
  ]);
});

test("downloads an icon, and rejects when it is not there", async () => {
  const { type, content } = await source.download("svg/jellyfin.svg");
  expect(type).toBe("image/svg+xml");
  expect(Buffer.from(content).toString()).toBe("<svg/>");
  await expect(source.download("svg/other.svg")).rejects.toThrow("404");
});
