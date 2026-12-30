import type { Figures, ServerTest } from "@varanda/contract";
import { beforeEach, expect, test } from "vitest";
import type { ServerTarget } from "./ports.ts";
import { createServers } from "./servers.ts";

const start = Date.parse("2030-01-01T00:00:00Z");
const figures = (uptimeInSeconds: number): Figures => ({
  processor: { name: null, usedPercent: uptimeInSeconds, temperatureInCelsius: null },
  memory: null,
  gpus: [],
  disks: [],
  uptimeInSeconds,
});
const down: ServerTest = { isReachable: false, reason: "unreachable" };

let seconds: number;
let requests: number;
let isUp: boolean;
let target: ServerTarget;
let servers: ReturnType<typeof createServers>;

beforeEach(() => {
  seconds = 0;
  requests = 0;
  isUp = true;
  target = {
    address: "http://nas:61208",
    username: "",
    password: "secret",
    acceptsInvalidCertificate: false,
  };
  servers = createServers({
    serverStore: { find: async (id) => (id === "nas" ? target : undefined) },
    readFigures: async () => {
      requests += 1;
      return isUp ? { isReachable: true, figures: figures(requests) } : down;
    },
    clock: () => new Date(start + seconds * 1000),
  });
});

const reportAt = (second: number) => {
  seconds = second;
  return servers.getReport("nas");
};

test("everyone looking at the same time shares one request", async () => {
  const [one, other] = await Promise.all([reportAt(0), reportAt(0)]);
  expect(one).toMatchObject({ state: "online", offlineSince: null, figures: figures(1) });
  expect(other).toEqual(one);
  await reportAt(3);
  expect(requests).toBe(1);
  expect((await reportAt(5)).figures).toEqual(figures(2));
});

test("one failure keeps the last figures, a second in a row means offline", async () => {
  await reportAt(0);
  isUp = false;
  expect(await reportAt(5)).toMatchObject({ state: "online", figures: figures(1) });
  expect(await reportAt(10)).toEqual({
    state: "offline",
    offlineSince: "2030-01-01T00:00:05.000Z",
    figures: null,
    history: [],
  });
  isUp = true;
  expect(await reportAt(15)).toMatchObject({ state: "online", offlineSince: null });
});

test("figures from before nobody was looking are never shown as current", async () => {
  await reportAt(0);
  isUp = false;
  expect(await reportAt(3600)).toEqual({
    state: "unknown",
    offlineSince: null,
    figures: null,
    history: [],
  });
  // That failure is old too by the time someone looks again.
  expect(await reportAt(7200)).toMatchObject({ state: "unknown" });
  expect(await reportAt(7205)).toMatchObject({
    state: "offline",
    offlineSince: "2030-01-01T02:00:00.000Z",
  });
});

test("what one address said is not shown for another", async () => {
  await reportAt(0);
  isUp = false;
  target = { ...target, address: "http://other:61208" };
  expect(await reportAt(1)).toMatchObject({ state: "unknown", figures: null, history: [] });
});

test("remembers the last minutes, and leaves a gap where there was no answer", async () => {
  const usageAt = async (second: number) =>
    (await reportAt(second)).history.map(({ readAt, processor }) => [
      readAt.slice(14, 19),
      processor,
    ]);
  await usageAt(0);
  isUp = false;
  await usageAt(10);
  isUp = true;
  expect(await usageAt(20)).toEqual([
    ["00:00", 1],
    ["00:20", 3],
  ]);
  expect(await usageAt(310)).toEqual([
    ["00:20", 3],
    ["05:10", 4],
  ]);
});
