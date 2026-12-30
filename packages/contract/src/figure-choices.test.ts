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
  columns: 4,
  surface: {},
  address: "http://192.168.1.10:61208",
  username: "",
  password: { kind: "none" },
  acceptsInvalidCertificate: false,
  figuresShownAs: "meter",
  figureChoices: usualFigureChoices,
  disks: [],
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

const { figureChoices: _, ...older } = server;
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
const choicesAfter = (file: unknown) => {
  const parsed = parseExport(file);
  if (!("content" in parsed)) return parsed.refusal;
  const [block] = parsed.content.page.blocks;
  return block?.kind === "server" && block.figureChoices;
};

test.each([1, 2, 3])("an Export of format %i keeps what its servers showed", (format) => {
  expect(choicesAfter(olderExport(format, []))).toEqual(usualFigureChoices);

  const choices = choicesAfter(olderExport(format, ["memory", "temperature", "uptime"]));
  expect(choices).toEqual(
    figureKinds.map((kind) => ({
      kind,
      isShown: kind !== "memory" && kind !== "uptime",
      label: "",
      shownAs: null,
      hiddenDetails: kind === "processor" || kind === "gpu" ? ["temperature"] : [],
    })),
  );
});

test("an older Export with an unknown figure is still refused", () => {
  expect(choicesAfter(olderExport(3, ["fans"]))).toBe("export-not-accepted");
  expect(choicesAfter(olderExport(3, undefined))).toBe("export-not-accepted");
});
