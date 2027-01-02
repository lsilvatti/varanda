import {
  type Appearance,
  defaultIdentity,
  maximumCodeLength,
  type Settings,
} from "@varanda/contract";
import { expect, test } from "vitest";
import { ApiError } from "../api.ts";
import {
  changedSections,
  type Draft,
  draftOf,
  failedSections,
  savesTheSame,
  unsavedSections,
  valuesOf,
} from "./draft.ts";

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
  integrationIntervalInSeconds: 30,
  searchEngine: "google",
  opensInNewTab: false,
  temperatureUnit: "celsius",
  sizeUnit: "automatic",
  statusShownAs: "text",
  hidesEditingButton: false,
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
  expect(isSaved({ openNetworks: { listed: [], typed: "" } })).toBe(false);
  expect(isSaved({ openNetworks: { ...saved.openNetworks, typed: "home" } })).toBe(false);
  expect(isSaved({ logo: { id: null, file: new File([], "logo.png") } })).toBe(false);
  expect(isSaved({ customCss: [] })).toBe(false);
  expect(isSaved({ statusShownAs: "dot" })).toBe(false);
});

test("what would be saved the same is not a change", () => {
  expect(isSaved({})).toBe(true);
  expect(isSaved({ name: " Varanda " })).toBe(true);
  expect(isSaved({ openNetworks: { ...saved.openNetworks, typed: " " } })).toBe(true);
  expect(isSaved({ customCss: [{ key: 7, name: "Corners ", content: "a {}" }] })).toBe(true);
  // Until its time field loses the focus, a change stands where it was typed.
  expect(isSaved({ changes: saved.changes.toReversed() })).toBe(true);
});

test("what no field shows yet is saved as it was", () => {
  const values = { ...settings, integrationIntervalInSeconds: 300 };
  expect(valuesOf(draftOf(appearance, values)).settings).toEqual(values);
});

test("a network saved twice is listed once, which is not a change", () => {
  const { openNetworks, ...others } = settings;
  const repeated = { ...others, openNetworks: [...openNetworks, ...openNetworks] };
  expect(draftOf(appearance, repeated).openNetworks).toEqual(saved.openNetworks);
});

test("each request answers for the sections with something it would change", () => {
  const draft: Draft = {
    ...saved,
    language: "pt",
    trustedProxies: { listed: ["10.0.0.2"], typed: "" },
    customCss: [],
  };

  expect(unsavedSections("settings", draft, saved)).toEqual(["networks"]);
  expect(unsavedSections("identity", draft, saved)).toEqual(["general"]);
  expect(unsavedSections("css", draft, saved)).toEqual(["customCode"]);
  expect(unsavedSections("choice", draft, saved)).toEqual([]);
});

test("the sections come in the order they have on the screen", () => {
  const draft: Draft = {
    ...saved,
    customJavaScript: [{ key: 0, name: "Banner", content: "1" }],
    integrationInterval: 300,
    openNetworks: { listed: ["10.0.0.0/8"], typed: "" },
    checkInterval: "30",
  };
  expect(unsavedSections("settings", draft, saved)).toEqual(["page", "networks", "customCode"]);
});

test("the changed sections are those of every request, also by what is typed but not added", () => {
  expect(changedSections(saved, saved)).toEqual([]);
  const draft: Draft = {
    ...saved,
    language: "pt",
    checkInterval: "30",
    integrationInterval: 60,
    openNetworks: { ...saved.openNetworks, typed: "10.0" },
    customCss: [],
    themeId: "night",
  };
  expect(changedSections(draft, saved)).toEqual([
    "general",
    "page",
    "theme",
    "networks",
    "customCode",
  ]);
});

test("a failure points at the section the answer is about, or else at all that were not saved", () => {
  const draft: Draft = {
    ...saved,
    checkInterval: "30",
    openNetworks: { listed: ["10.0.0.0/8"], typed: "" },
    customJavaScript: [{ key: 0, name: "Long", content: "x".repeat(maximumCodeLength + 1) }],
    name: "Home",
    language: "pt",
  };
  const failed = (part: "settings" | "identity", error: Error) =>
    failedSections(part, error, draft, saved);

  expect(failed("settings", new ApiError("network-not-private"))).toEqual(["networks"]);
  expect(failed("settings", new ApiError("invalid-request"))).toEqual(["customCode"]);
  expect(failed("settings", new TypeError("Failed to fetch"))).toEqual([
    "page",
    "networks",
    "customCode",
  ]);
  expect(failed("identity", new ApiError("image-not-accepted"))).toEqual(["general"]);
  expect(failed("identity", new ApiError("invalid-request"))).toEqual(["general"]);
  expect(
    failedSections(
      "settings",
      new ApiError("invalid-request"),
      { ...saved, integrationInterval: 5 },
      saved,
    ),
  ).toEqual(["page"]);
});
