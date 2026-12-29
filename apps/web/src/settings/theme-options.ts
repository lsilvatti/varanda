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
