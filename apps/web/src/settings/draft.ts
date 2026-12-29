import type { Appearance, Language, Settings, ThemeId } from "@varanda/contract";
import { type CodeRow, withoutKey } from "./code-list.tsx";
import type { PickedImage } from "./image-field.tsx";
import { networksIn } from "./networks.ts";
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
  opensInNewTab: boolean;
  temperatureUnit: Settings["temperatureUnit"];
  /** Text, with one on each line. */
  openNetworks: string;
  trustedProxies: string;
  customCss: CodeRow[];
  customJavaScript: CodeRow[];
  themeId: ThemeId;
  changesWithTime: boolean;
  changes: ChangeRow[];
};

export function draftOf({ identity, customCss, choice }: Appearance, settings: Settings): Draft {
  return {
    name: identity.name,
    language: identity.language,
    logo: { id: identity.logoId },
    favicon: { id: identity.faviconId },
    searchEngine: settings.searchEngine,
    checkInterval: String(settings.checkIntervalInSeconds),
    opensInNewTab: settings.opensInNewTab,
    temperatureUnit: settings.temperatureUnit,
    openNetworks: settings.openNetworks.join("\n"),
    trustedProxies: settings.trustedProxies.join("\n"),
    customCss: customCss.map((code, key) => ({ ...code, key })),
    customJavaScript: settings.customJavaScript.map((code, key) => ({ ...code, key })),
    themeId: choice.themeId,
    changesWithTime: choice.changesWithTime,
    changes: choice.changes.map((change, key) => ({ ...change, key })),
  };
}

const savedCode = (row: CodeRow) => ({ ...withoutKey(row), name: row.name.trim() });

/** What saving would send, in the form the server keeps it. */
export function valuesOf(draft: Draft) {
  const { themeId, changesWithTime } = draft;
  return {
    settings: {
      searchEngine: draft.searchEngine,
      opensInNewTab: draft.opensInNewTab,
      temperatureUnit: draft.temperatureUnit,
      openNetworks: networksIn(draft.openNetworks),
      trustedProxies: networksIn(draft.trustedProxies),
      customJavaScript: draft.customJavaScript.map(savedCode),
      checkIntervalInSeconds: Number(draft.checkInterval),
    },
    identity: {
      language: draft.language,
      name: draft.name.trim(),
      logo: draft.logo,
      favicon: draft.favicon,
    },
    customCss: draft.customCss.map(savedCode),
    choice: {
      themeId,
      changesWithTime,
      changes: sortedByTime(draft.changes).map(({ startsAt, themeId }) => ({ startsAt, themeId })),
    },
  };
}

/** A file serializes as an empty object, which is enough to tell that an image was picked. */
export const savesTheSame = (one: Draft, other: Draft) =>
  JSON.stringify(valuesOf(one)) === JSON.stringify(valuesOf(other));

/** For when a Theme is deleted after being chosen, but before that choice was saved. */
export function withoutTheme(draft: Draft, deletedId: ThemeId): Draft {
  const replaced = (id: ThemeId) => (id === deletedId ? "morning" : id);
  return {
    ...draft,
    themeId: replaced(draft.themeId),
    changes: draft.changes.map((row) => ({ ...row, themeId: replaced(row.themeId) })),
  };
}
