import { type Appearance, defaultIdentity, type Settings } from "@varanda/contract";
import { expect, test } from "vitest";
import { type Draft, draftOf, savesTheSame } from "./draft.ts";

const appearance: Appearance = {
  identity: defaultIdentity,
  customCss: [{ name: "Corners", content: "a {}" }],
  choice: {
    themeId: "morning",
    changesWithTime: true,
    changes: [
      { startsAt: "06:00", themeId: "morning" },
      { startsAt: "18:00", themeId: "night" },
    ],
  },
  themes: [],
};

const settings: Settings = {
  checkIntervalInSeconds: 60,
  searchEngine: "google",
  opensInNewTab: false,
  temperatureUnit: "celsius",
  openNetworks: ["192.168.1.0/24"],
  trustedProxies: [],
  customJavaScript: [],
};

const saved = draftOf(appearance, settings);
const isSaved = (values: Partial<Draft>) => savesTheSame({ ...saved, ...values }, saved);

test("a draft that would save something else is a change", () => {
  expect(isSaved({ checkInterval: "30" })).toBe(false);
  expect(isSaved({ checkInterval: "" })).toBe(false);
  expect(isSaved({ name: "   " })).toBe(false);
  expect(isSaved({ openNetworks: "home" })).toBe(false);
  expect(isSaved({ logo: { id: null, file: new File([], "logo.png") } })).toBe(false);
  expect(isSaved({ customCss: [] })).toBe(false);
});

test("what would be saved the same is not a change", () => {
  expect(isSaved({})).toBe(true);
  expect(isSaved({ name: " Varanda " })).toBe(true);
  expect(isSaved({ openNetworks: " 192.168.1.0/24\n" })).toBe(true);
  expect(isSaved({ customCss: [{ key: 7, name: "Corners ", content: "a {}" }] })).toBe(true);
  // Until its time field loses the focus, a change stands where it was typed.
  expect(isSaved({ changes: saved.changes.toReversed() })).toBe(true);
});
