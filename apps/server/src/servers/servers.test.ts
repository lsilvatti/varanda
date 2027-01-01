import {
  defaultHeader,
  type Figures,
  type Page,
  type Server,
  type ServerTest,
  usualFigureChoices,
} from "@varanda/contract";
import { beforeEach, expect, test } from "vitest";
import type { ServerTarget } from "./ports.ts";
import { createServers } from "./servers.ts";

const start = Date.parse("2030-01-01T00:00:00Z");
const figures = (uptimeInSeconds: number): Figures => ({
  processor: { name: null, usedPercent: uptimeInSeconds, temperatureInCelsius: null },
  memory: null,
  gpus: [],
  disks: [],
  adapters: [],
  uptimeInSeconds,
});
const down: ServerTest = { isReachable: false, reason: "unreachable" };

let seconds: number;
let requests: number;
let isUp: boolean;
let target: ServerTarget;
let block: Server;
let page: Page;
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
  block = {
    kind: "server",
    id: "nas",
    name: "NAS",
    url: null,
    columns: 6,
    isCollapsible: false,
    surface: {},
    address: target.address,
    username: "",
    password: { kind: "stored" },
    acceptsInvalidCertificate: false,
    figuresShownAs: "history",
    layout: "grid",
    almostFullPercent: null,
    figureChoices: usualFigureChoices,
    disks: [],
    adapters: [],
  };
  page = { width: "normal", header: defaultHeader, blocks: [block] };
  servers = createServers({
    pages: { read: async () => page },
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

const collectAt = async (second: number) => {
  seconds = second;
  await servers.collectHistories();
  // Collecting does not wait for the answers.
  await new Promise(setImmediate);
};

test("whoever arrives finds the minutes when nobody was looking", async () => {
  await collectAt(0);
  await collectAt(8);
  await collectAt(16);
  expect((await reportAt(17)).history.map(({ processor }) => processor)).toEqual([1, 2, 3]);
  expect(requests).toBe(3);
});

test("a server that stopped answering while nobody was looking is offline at once", async () => {
  await collectAt(0);
  isUp = false;
  await collectAt(8);
  await collectAt(16);
  expect(await reportAt(17)).toMatchObject({
    state: "offline",
    offlineSince: "2030-01-01T00:00:08.000Z",
  });
});

test("collecting shares the requests of those who are looking", async () => {
  await reportAt(0);
  await collectAt(2);
  expect(requests).toBe(1);
});

const withStyle = (
  kind: Server["figureChoices"][number]["kind"],
  choice: Partial<Server["figureChoices"][number]>,
) => usualFigureChoices.map((usual) => (usual.kind === kind ? { ...usual, ...choice } : usual));

test.each<[string, Partial<Server>, number]>([
  ["the Block", { figuresShownAs: "history" }, 1],
  [
    "one figure",
    { figuresShownAs: "ring", figureChoices: withStyle("memory", { shownAs: "history" }) },
    1,
  ],
  [
    "only a hidden figure",
    {
      figuresShownAs: "ring",
      figureChoices: withStyle("memory", { shownAs: "history", isShown: false }),
    },
    0,
  ],
  ["nothing", { figuresShownAs: "meter" }, 0],
])("with a history in %s, collects as needed", async (_, choices, expected) => {
  page = { ...page, blocks: [{ ...block, ...choices }] };
  await collectAt(0);
  expect(requests).toBe(expected);
});

test("a history of disks alone is not collected, because they have none", async () => {
  const figureChoices = usualFigureChoices.map((choice) => ({
    ...choice,
    isShown: choice.kind === "disks",
  }));
  page = { ...page, blocks: [{ ...block, figureChoices }] };
  await collectAt(0);
  expect(requests).toBe(0);
});
