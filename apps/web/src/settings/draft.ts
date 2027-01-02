import {
  type Appearance,
  type Language,
  type Settings,
  settingsSchema,
  type ThemeId,
} from "@varanda/contract";
import { ApiError } from "../api.ts";
import { type Section, sections } from "../settings-address.ts";
import { type CodeRow, withoutKey } from "./code-list.tsx";
import type { PickedImage } from "./image-field.tsx";
import { type NetworkList, networksOf } from "./networks.ts";
import { type ChangeRow, sortedByTime } from "./theme-changes.ts";

/** Everything the settings form holds until it is saved. */
export type Draft = {
  name: string;
  language: Language | null;
  logo: PickedImage;
  favicon: PickedImage;
  searchEngine: Settings["searchEngine"];
  /** Text, because a number being typed can be empty for a moment. */
  checkInterval: string;
  integrationInterval: number;
  opensInNewTab: boolean;
  temperatureUnit: Settings["temperatureUnit"];
  sizeUnit: Settings["sizeUnit"];
  statusShownAs: Settings["statusShownAs"];
  hidesEditingButton: boolean;
  openNetworks: NetworkList;
  trustedProxies: NetworkList;
  customCss: CodeRow[];
  customJavaScript: CodeRow[];
  themeId: ThemeId;
  changesWithTime: boolean;
  changes: ChangeRow[];
};

/** Each once, although an Import may bring one twice, because the rows are told apart by them. */
const savedNetworks = (networks: string[]): NetworkList => ({
  listed: [...new Set(networks)],
  typed: "",
});

export function draftOf({ identity, customCss, choice }: Appearance, settings: Settings): Draft {
  return {
    name: identity.name,
    language: identity.language,
    logo: { id: identity.logoId },
    favicon: { id: identity.faviconId },
    searchEngine: settings.searchEngine,
    checkInterval: String(settings.checkIntervalInSeconds),
    integrationInterval: settings.integrationIntervalInSeconds,
    opensInNewTab: settings.opensInNewTab,
    temperatureUnit: settings.temperatureUnit,
    sizeUnit: settings.sizeUnit,
    statusShownAs: settings.statusShownAs,
    hidesEditingButton: settings.hidesEditingButton,
    openNetworks: savedNetworks(settings.openNetworks),
    trustedProxies: savedNetworks(settings.trustedProxies),
    customCss: customCss.map((code, key) => ({ ...code, key })),
    customJavaScript: settings.customJavaScript.map((code, key) => ({ ...code, key })),
    themeId: choice.themeId,
    changesWithTime: choice.changesWithTime,
    changes: choice.changes.map((change, key) => ({ ...change, key })),
  };
}

const savedCode = (row: CodeRow) => ({ ...withoutKey(row), name: row.name.trim() });

/** What saving would send, in the form the server keeps it. Each part is a request of its own. */
export function valuesOf(draft: Draft) {
  const { themeId, changesWithTime } = draft;
  return {
    settings: {
      searchEngine: draft.searchEngine,
      opensInNewTab: draft.opensInNewTab,
      temperatureUnit: draft.temperatureUnit,
      sizeUnit: draft.sizeUnit,
      statusShownAs: draft.statusShownAs,
      hidesEditingButton: draft.hidesEditingButton,
      openNetworks: networksOf(draft.openNetworks),
      trustedProxies: networksOf(draft.trustedProxies),
      customJavaScript: draft.customJavaScript.map(savedCode),
      checkIntervalInSeconds: Number(draft.checkInterval),
      integrationIntervalInSeconds: draft.integrationInterval,
    },
    identity: {
      language: draft.language,
      name: draft.name.trim(),
      logo: draft.logo,
      favicon: draft.favicon,
    },
    css: { customCss: draft.customCss.map(savedCode) },
    choice: {
      themeId,
      changesWithTime,
      changes: sortedByTime(draft.changes).map(({ startsAt, themeId }) => ({ startsAt, themeId })),
    },
  };
}

/** A file serializes as an empty object, which is enough to tell that an image was picked. */
const isSame = (one: unknown, other: unknown) => JSON.stringify(one) === JSON.stringify(other);

export const savesTheSame = (one: Draft, other: Draft) => isSame(valuesOf(one), valuesOf(other));

type Values = ReturnType<typeof valuesOf>;
export type Part = keyof Values;

/** Where each value stands on the screen, because a part may have values of several sections. */
const sectionOf: { [Name in Part]: Record<keyof Values[Name], Section> } = {
  settings: {
    searchEngine: "page",
    opensInNewTab: "page",
    temperatureUnit: "page",
    sizeUnit: "page",
    statusShownAs: "page",
    checkIntervalInSeconds: "page",
    integrationIntervalInSeconds: "page",
    hidesEditingButton: "networks",
    openNetworks: "networks",
    trustedProxies: "networks",
    customJavaScript: "customCode",
  },
  identity: { language: "general", name: "general", logo: "general", favicon: "general" },
  css: { customCss: "customCode" },
  choice: { themeId: "theme", changesWithTime: "theme", changes: "theme" },
};

/** In the order they are saved. */
export const parts = Object.keys(sectionOf) as Part[];

function sectionsWith(part: Part, isIncluded: (value: string) => boolean): Section[] {
  const included = Object.entries(sectionOf[part]).filter(([value]) => isIncluded(value));
  return sections.filter((section) => included.some(([, its]) => its === section));
}

/** The sections where saving this part would change something. */
export function unsavedSections(part: Part, draft: Draft, saved: Draft): Section[] {
  const values: Record<string, unknown> = valuesOf(draft)[part];
  const savedValues: Record<string, unknown> = valuesOf(saved)[part];
  return sectionsWith(part, (value) => !isSame(values[value], savedValues[value]));
}

/** The sections a failure is about, or all that it left unsaved when the answer does not tell. */
export function failedSections(part: Part, error: unknown, draft: Draft, saved: Draft): Section[] {
  const code = error instanceof ApiError ? error.code : undefined;
  if (code === "network-not-private") return ["networks"];
  if (code === "image-not-accepted") return ["general"];
  if (code === "invalid-request" && part === "settings") {
    const issues = settingsSchema.safeParse(valuesOf(draft).settings).error?.issues ?? [];
    const invalid = sectionsWith(part, (value) => issues.some(({ path }) => path[0] === value));
    if (invalid.length > 0) return invalid;
  }
  return unsavedSections(part, draft, saved);
}

/** The sections where saving everything would change something. */
export const changedSections = (draft: Draft, saved: Draft): Section[] =>
  sections.filter((section) =>
    parts.some((part) => unsavedSections(part, draft, saved).includes(section)),
  );

/** The sections with something to save, besides those that failed. */
export const waitingSections = (failed: Section[], draft: Draft, saved: Draft): Section[] =>
  changedSections(draft, saved).filter((section) => !failed.includes(section));

/** For when a Theme is deleted after being chosen, but before that choice was saved. */
export function withoutTheme(draft: Draft, deletedId: ThemeId): Draft {
  const replaced = (id: ThemeId) => (id === deletedId ? "morning" : id);
  return {
    ...draft,
    themeId: replaced(draft.themeId),
    changes: draft.changes.map((row) => ({ ...row, themeId: replaced(row.themeId) })),
  };
}
