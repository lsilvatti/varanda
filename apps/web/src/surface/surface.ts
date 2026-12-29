import type { Surface } from "@varanda/contract";
import type { CSSProperties } from "react";
import { contrast, mix, readable, textOn } from "../theme/color.ts";
import type { Palette } from "../theme/palette.ts";

/** Without a radius, corners are as the variables of the page say, which differs between parts. */
export type ResolvedSurface = Required<Omit<Surface, "radiusInPixels">> &
  Pick<Surface, "radiusInPixels">;

const initialSurface: ResolvedSurface = {
  color: "panel",
  opacityInPercent: 100,
  blurInPercent: 0,
  borderInPixels: 0,
  borderColor: "primary",
  shadow: "none",
};

/** What the corners measure while no radius is chosen: --varanda-panel-radius, and that of a bar. */
export const usualRadiusInPixels = { block: 20, headerPart: 16 };

/** For a background behind other surfaces, which are usually opaque and so stand out on it. */
export const initialBackground: Surface = { opacityInPercent: 50 };

/** Below this, a wallpaper with strong contrasts can make text hard to read. */
export const safeOpacityInPercent = 50;

/** From the Theme to the Service. Each level changes only what it sets. */
export const resolveSurface = (...levels: Surface[]) =>
  Object.assign({}, initialSurface, ...levels) as ResolvedSurface;

/** The same as the greatest blur of a wallpaper. */
const maximumBlurInPixels = 40;

const shadows: Record<ResolvedSurface["shadow"], string> = {
  none: "none",
  soft: "0 1px 5px rgb(0 0 0 / 0.18)",
  medium: "0 4px 14px rgb(0 0 0 / 0.26)",
  strong: "0 8px 28px rgb(0 0 0 / 0.42)",
};

/**
 * What page.css needs to paint a surface. As variables, because properties set on the element would
 * win over custom CSS. Those left out keep the look of the Theme.
 */
export function surfaceVariables(
  surface: ResolvedSurface,
  palette: Palette,
  base = palette.background,
) {
  const { color, opacityInPercent, borderInPixels, radiusInPixels, shadow } = surface;
  const variables: Record<`--surface-${string}`, string> = {};
  if (color !== "panel" || opacityInPercent < 100) {
    const { ink, muted, behind } = inkOn(surface, palette, base);
    variables["--surface-color"] =
      `color-mix(in srgb, ${reference(color)} ${opacityInPercent}%, transparent)`;
    if (ink !== palette.ink) variables["--surface-ink"] = ink;
    if (muted !== palette.muted) variables["--surface-muted"] = muted;
    if (iconBackgroundOn(behind, palette) === "panel") {
      variables["--surface-icon"] = reference("panel");
      variables["--surface-on-icon"] = "var(--varanda-ink)";
    }
  }
  if (opacityInPercent < 100 && surface.blurInPercent > 0) {
    const pixels = (surface.blurInPercent / 100) * maximumBlurInPixels;
    variables["--surface-blur"] = `blur(${pixels}px)`;
  }
  if (borderInPixels > 0) {
    variables["--surface-border"] = `${borderInPixels}px solid ${reference(surface.borderColor)}`;
  }
  if (radiusInPixels !== undefined) variables["--surface-radius"] = `${radiusInPixels}px`;
  if (shadow !== "none") variables["--surface-shadow"] = shadows[shadow];
  return variables as CSSProperties;
}

/**
 * The colors for text on a surface, measured on what is seen when the base shows through it: the
 * background of the Theme, or that of the Group.
 */
export function inkOn(
  { color, opacityInPercent }: ResolvedSurface,
  palette: Palette,
  base = palette.background,
) {
  const own = colorOf(color, palette);
  const behind = mix(base, own, opacityInPercent / 100);
  const isReadable = (text: string) => contrast(text, behind) >= 4.5;

  const [preferred] = [intendedInk(color, palette), palette.ink].filter(isReadable);
  const ink = preferred ?? textOn(behind);
  const muted =
    ink === palette.ink && isReadable(palette.muted)
      ? palette.muted
      : readable(mix(ink, behind, 0.2), behind, 4.5);
  return { ink, muted, behind };
}

/** Behind the icon of a Service. The accent color would vanish on something nearly the same. */
export const iconBackgroundOn = (behind: string, palette: Palette) =>
  contrast(palette.accent, behind) < 1.15 ? "panel" : "accent";

/** The bars of a server's figures, which must stand out from what they are on. */
export function meterVariables(behind: string, palette: Palette) {
  const { primary, error } = palette;
  const [usual, almostFull] = [primary, error].map((color) => readable(color, behind, 3));
  return {
    ...(usual !== primary && { "--surface-meter": usual }),
    ...(almostFull !== error && { "--surface-meter-full": almostFull }),
  } as CSSProperties;
}

/** As #rrggbb, for calculating and for a color field to start from. */
export const colorOf = (color: ResolvedSurface["color"], palette: Palette) =>
  isOfTheme(color) ? palette[color] : color;

function intendedInk(color: ResolvedSurface["color"], palette: Palette) {
  if (!isOfTheme(color)) return textOn(color);
  return { panel: palette.ink, primary: palette.onPrimary, accent: palette.onAccent }[color];
}

const themeColors = ["panel", "primary", "accent"] as const;
export type ThemeColor = (typeof themeColors)[number];
export const isOfTheme = (color: string): color is ThemeColor =>
  (themeColors as readonly string[]).includes(color);

/** By name, so that changing the variable in custom CSS also changes the surface. */
const reference = (color: ResolvedSurface["color"]) =>
  isOfTheme(color) ? `var(--varanda-${color})` : color;
