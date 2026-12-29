import type { Appearance, Language, Settings, ThemeId } from "@varanda/contract";
import type { CodeRow } from "./code-list.tsx";
import type { PickedImage } from "./image-field.tsx";
import type { ChangeRow } from "./theme-changes.ts";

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

/** For when a Theme is deleted after being chosen, but before that choice was saved. */
export function withoutTheme(draft: Draft, deletedId: ThemeId): Draft {
  const replaced = (id: ThemeId) => (id === deletedId ? "morning" : id);
  return {
    ...draft,
    themeId: replaced(draft.themeId),
    changes: draft.changes.map((row) => ({ ...row, themeId: replaced(row.themeId) })),
  };
}
