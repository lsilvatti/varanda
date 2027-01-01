import { beforeEach, expect, test } from "vitest";
import { createIcons } from "./icons.ts";
import type { CollectedIcon, IconList } from "./ports.ts";

const icon = (name: string, ...aliases: string[]): CollectedIcon => ({
  name,
  aliases,
  files: [name],
});
const collection = [
  icon("jellyfin-vue"),
  icon("jellyfin"),
  icon("homer"),
  icon("home-assistant"),
  icon("pi-hole", "DNS"),
  icon("adguard-home", "DNS", "AdBlocker"),
];

let now: number;
let requests: number;
let downloads: number;
let isReachable: boolean;
let saved: IconList | undefined;
let icons: ReturnType<typeof createIcons>;

beforeEach(() => {
  now = Date.parse("2030-01-01T00:00:00Z");
  requests = 0;
  downloads = 0;
  isReachable = true;
  saved = undefined;
  icons = createIcons({
    clock: () => new Date(now),
    images: { add: async () => {}, find: async () => undefined },
    iconListStore: {
      read: async () => saved,
      save: async (list) => {
        saved = list;
      },
    },
    iconSource: {
      async list() {
        requests += 1;
        if (!isReachable) throw new Error("unreachable");
        return collection;
      },
      async download(file) {
        downloads += 1;
        if (!isReachable || file === "missing") throw new Error("unreachable");
        return { type: "image/svg+xml", content: Buffer.from(`<svg id="${file}"/>`) };
      },
    },
  });
});

test.each([
  ["Jellyfin", "jellyfin", ["jellyfin", "jellyfin-vue"]],
  ["PIHOLE", "pi-hole", ["pi-hole"]],
  ["ad blocker", "adguard-home", ["adguard-home"]],
  // Two answer to it, so neither is surely the one meant.
  ["dns", null, ["pi-hole", "adguard-home"]],
  ["jelly", null, ["jellyfin", "jellyfin-vue"]],
  // A whole word comes before a shorter name that only starts the same.
  ["home", null, ["home-assistant", "homer", "adguard-home"]],
  ["nothing", null, []],
  [" - ", null, []],
])("searching for %s", async (text, exact, names) => {
  expect(await icons.search(text)).toEqual({ exact, names });
});

const week = 7 * 24 * 60 * 60 * 1000;

test("asks for the list once a week, however many searches there are", async () => {
  await Promise.all([icons.search("a"), icons.search("b")]);
  now += week - 1;
  await icons.search("c");
  expect(requests).toBe(1);

  now += 1;
  await icons.search("d");
  expect(requests).toBe(2);
});

test("goes on with an old list while the collection is out of reach", async () => {
  await icons.search("jellyfin");
  isReachable = false;
  now += week;

  expect((await icons.search("jellyfin")).exact).toBe("jellyfin");
  await icons.search("jellyfin");
  expect(requests).toBe(2);
});

test("says so when there is no list at all, and tries again next time", async () => {
  isReachable = false;
  await expect(icons.search("jellyfin")).rejects.toMatchObject({ code: "icons-unreachable" });
  isReachable = true;
  expect((await icons.search("jellyfin")).exact).toBe("jellyfin");
});

test("previews an icon matched by name or unique alias, and caches it in memory", async () => {
  const first = await icons.preview("Jellyfin");
  expect(first.type).toBe("image/svg+xml");
  expect(Buffer.from(first.content).toString()).toBe('<svg id="jellyfin"/>');

  // Repeated and concurrent lookups reuse the cached preview without another download.
  await Promise.all([icons.preview("jellyfin"), icons.preview("JELLYFIN")]);
  expect(downloads).toBe(1);

  const byAlias = await icons.preview("AdBlocker");
  expect(Buffer.from(byAlias.content).toString()).toBe('<svg id="adguard-home"/>');
  expect(downloads).toBe(2);
});

test("preview refuses unknown or ambiguous names without downloading anything", async () => {
  await expect(icons.preview("unknown-app")).rejects.toMatchObject({ code: "not-found" });
  await expect(icons.preview("dns")).rejects.toMatchObject({ code: "not-found" });
  await expect(icons.preview("   ")).rejects.toMatchObject({ code: "not-found" });
  expect(downloads).toBe(0);
});
