import { builtInThemeIds, type Theme, type ThemeId } from "@varanda/contract";
import { useTranslation } from "react-i18next";

export type ThemeOption = { id: ThemeId; name: string };

/** Built-in Themes have translated names. The others have the name the Administrator gave. */
export function useThemeOptions(themes: Theme[]): ThemeOption[] {
  const { t } = useTranslation();
  return [...builtInThemeIds.map((id) => ({ id, name: t(`theme.names.${id}`) })), ...themes];
}

/** What a Theme gives a Surface to, in the order of the page. */
export const surfaceTargets = ["header", "group", "service", "server"] as const;
export type SurfaceTarget = (typeof surfaceTargets)[number];

const maximumNameLength = 100;

/** A name for a copy that no other Theme has, numbered from the second one. */
export function copyName(source: string, taken: string[], copy: (name: string) => string) {
  const used = new Set(taken.map((name) => name.toLocaleLowerCase()));
  for (let number = 1; ; number++) {
    const suffix = number === 1 ? "" : ` ${number}`;
    const room = maximumNameLength - copy("").length - suffix.length;
    const name = `${copy(source.slice(0, room).trimEnd())}${suffix}`;
    if (!used.has(name.toLocaleLowerCase())) return name;
  }
}
