import type { Appearance, BuiltInThemeId, Theme, ThemeId } from "@varanda/contract";
import { builtInThemes } from "./built-in-themes.ts";
import type { Look, Palette } from "./palette.ts";

export type ResolvedTheme = {
  id: ThemeId;
  look: Look;
  /** Only for built-in Themes. The colors of the others are calculated. */
  palette?: Palette;
};

export const imageUrl = (id: string) => `/api/images/${id}`;

/** Follows the clock of the browser, which is where the person looking at the page is. */
export function currentTheme({ choice, themes }: Appearance, now: Date) {
  return resolveTheme(choice.changesWithTime ? themeIdAt(choice, now) : choice.themeId, themes);
}

function themeIdAt({ changes, themeId }: Appearance["choice"], now: Date) {
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const time = `${String(now.getHours()).padStart(2, "0")}:${minutes}`;
  // Before the first change of the day, the last one of the day before still applies.
  const current = changes.findLast(({ startsAt }) => startsAt <= time) ?? changes.at(-1);
  return current?.themeId ?? themeId;
}

export function resolveTheme(id: ThemeId, themes: Theme[]): ResolvedTheme {
  const theme = themes.find((theme) => theme.id === id);
  if (theme) return { id, look: lookOf(theme) };
  const builtInId = id in builtInThemes ? (id as BuiltInThemeId) : "morning";
  return { id: builtInId, ...builtInThemes[builtInId] };
}

function lookOf({ id: _id, name: _name, background, ...look }: Theme): Look {
  if (background.kind !== "image") return { ...look, background };
  const { imageId, ...options } = background;
  return { ...look, background: { ...options, url: imageUrl(imageId) } };
}
