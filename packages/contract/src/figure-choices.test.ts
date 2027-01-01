import { expect, test } from "vitest";
import {
  type FigureChoice,
  figureKinds,
  parseExport,
  type Server,
  serverSchema,
  usualFigureChoices,
} from "./index.ts";

const server: Server = {
  kind: "server",
  id: "3f2b8c1e-5d4a-4f6b-8a7c-000000000003",
  name: "NAS",
  url: null,
  columns: 4,
  isCollapsible: false,
  surface: {},
  address: "http://192.168.1.10:61208",
  username: "",
  password: { kind: "none" },
  acceptsInvalidCertificate: false,
  figuresShownAs: "meter",
  layout: "grid",
  almostFullPercent: 90,
  figureChoices: usualFigureChoices,
  disks: [],
  adapters: [],
};
const withChoice = (kind: FigureChoice["kind"], values: Partial<FigureChoice>) => ({
  ...server,
  figureChoices: usualFigureChoices.map((choice) =>
    choice.kind === kind ? { ...choice, ...values } : choice,
  ),
});
const isAccepted = (value: unknown) => serverSchema.safeParse(value).success;

test("a server lists every kind of figure once, in any order", () => {
  expect(isAccepted(server)).toBe(true);
  expect(isAccepted({ ...server, figureChoices: usualFigureChoices.toReversed() })).toBe(true);

  const [first, ...others] = usualFigureChoices;
  expect(isAccepted({ ...server, figureChoices: others })).toBe(false);
  expect(isAccepted({ ...server, figureChoices: [...others, others[0]] })).toBe(false);
  expect(isAccepted({ ...server, figureChoices: [...usualFigureChoices, first] })).toBe(false);
});

test.each<[string, FigureChoice["kind"], Partial<FigureChoice>, boolean]>([
  ["a History of the processor", "processor", { shownAs: "history" }, true],
  ["a History of the disks", "disks", { shownAs: "history" }, false],
  ["a ring for the disks", "disks", { shownAs: "ring" }, true],
  ["a History of the network", "adapters", { shownAs: "history" }, true],
  ["a bar for the network", "adapters", { shownAs: "meter" }, false],
  ["only what the network sends", "adapters", { hiddenDetails: ["received"] }, true],
  ["what a processor sends", "processor", { hiddenDetails: ["sent"] }, false],
  ["a style for the uptime", "uptime", { shownAs: "ring" }, false],
  ["a label for the uptime", "uptime", { label: "Awake" }, false],
  ["the temperature of a GPU", "gpu", { hiddenDetails: ["model", "temperature", "memory"] }, true],
  ["the temperature of the memory", "memory", { hiddenDetails: ["temperature"] }, false],
  ["the same detail twice", "disks", { hiddenDetails: ["amount", "amount"] }, false],
  ["a label that is too long", "gpu", { label: "a".repeat(101) }, false],
])("accepts only what a figure has: %s", (_, kind, values, expected) => {
  expect(isAccepted(withChoice(kind, values))).toBe(expected);
});

test("trims a label", () => {
  const { figureChoices } = serverSchema.parse(withChoice("gpu", { label: " Graphics " }));
  expect(figureChoices.find(({ kind }) => kind === "gpu")?.label).toBe("Graphics");
});

test.each<[Partial<Server>, boolean]>([
  [{ url: null }, true],
  [{ url: "http://192.168.1.10:8006" }, true],
  [{ url: "https://proxmox.local" }, true],
  [{ url: "javascript:alert(1)" }, false],
  [{ url: "ftp://nas.local" }, false],
  [{ url: "" }, false],
  [{ layout: "list" }, true],
  [{ layout: "compact" }, true],
  [{ almostFullPercent: 50 }, true],
  [{ almostFullPercent: 99 }, true],
  [{ almostFullPercent: null }, true],
  [{ almostFullPercent: 49 }, false],
  [{ almostFullPercent: 100 }, false],
  [{ almostFullPercent: 90.5 }, false],
])("a server with %o is accepted: %s", (values, expected) => {
  expect(isAccepted({ ...server, ...values })).toBe(expected);
});

test("refuses a layout that does not exist", () => {
  expect(isAccepted({ ...server, layout: "masonry" })).toBe(false);
});

const {
  url: _url,
  figureChoices: _,
  layout: _layout,
  almostFullPercent: _percent,
  adapters: _adapters,
  ...older
} = server;
/** As it was before figures had choices of their own. */
const olderExport = (format: number, hiddenFigures: unknown) => ({
  format,
  exportedAt: "2026-12-01T12:00:00.000Z",
  page: {
    width: "normal",
    header: {
      staysAtTop: true,
      background: null,
      partSurface: {},
      weather: { city: null, showsCityName: true },
      parts: ["brand", "shortcuts", "search", "clock", "weather", "menu"].map((kind) => ({
        kind,
        isShown: true,
        surface: {},
      })),
    },
    blocks: [{ ...older, hiddenFigures }],
  },
  settings: {
    customJavaScript: [],
    checkIntervalInSeconds: 60,
    searchEngine: "google",
    opensInNewTab: false,
    temperatureUnit: "celsius",
    openNetworks: [],
    trustedProxies: [],
  },
  appearance: {
    identity: { language: null, name: "Varanda", logoId: null, faviconId: null },
    customCss: [],
    choice: {
      themeId: "morning",
      changesWithTime: false,
      changes: [
        { startsAt: "06:00", themeId: "morning" },
        { startsAt: "18:00", themeId: "night" },
      ],
    },
    themes: [],
  },
  images: [],
});
const serverAfter = (file: unknown) => {
  const parsed = parseExport(file);
  if (!("content" in parsed)) return parsed.refusal;
  const [block] = parsed.content.page.blocks;
  return block?.kind === "server" ? block : undefined;
};
const choicesAfter = (file: unknown) => {
  const imported = serverAfter(file);
  return typeof imported === "object" ? imported.figureChoices : imported;
};

test.each([1, 2, 3])("an Export of format %i keeps what its servers showed", (format) => {
  expect(choicesAfter(olderExport(format, []))).toEqual(
    // The network came later, and does not appear by itself on a Page that was finished.
    usualFigureChoices.map((choice) => ({ ...choice, isShown: choice.kind !== "adapters" })),
  );

  const choices = choicesAfter(olderExport(format, ["memory", "temperature", "uptime"]));
  expect(choices).toEqual(
    figureKinds.map((kind) => ({
      kind,
      isShown: kind !== "memory" && kind !== "uptime" && kind !== "adapters",
      label: "",
      shownAs: null,
      hiddenDetails: kind === "processor" || kind === "gpu" ? ["temperature"] : [],
    })),
  );
});

test.each([1, 2, 3])("an Export of format %i keeps the look its servers had", (format) => {
  expect(serverAfter(olderExport(format, []))).toMatchObject({
    url: null,
    layout: "grid",
    almostFullPercent: 90,
  });
});

test("an older Export with an unknown figure is still refused", () => {
  expect(choicesAfter(olderExport(3, ["fans"]))).toBe("export-not-accepted");
  expect(choicesAfter(olderExport(3, undefined))).toBe("export-not-accepted");
});
