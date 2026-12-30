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
  borderStyle: "solid",
  borderColor: "primary",
  borderOpacityInPercent: 100,
  shadow: "none",
  shadowColor: "black",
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

function shadowValue(shadow: ResolvedSurface["shadow"], color: ResolvedSurface["shadowColor"]) {
  const isBlack = color === "black";
  const tint = (percent: number) =>
    isBlack
      ? `rgb(0 0 0 / ${percent / 100})`
      : `color-mix(in srgb, ${shadowReference(color)} ${percent}%, transparent)`;
  if (shadow === "soft") return `0 1px 5px ${tint(isBlack ? 18 : 28)}`;
  if (shadow === "medium") return `0 4px 14px ${tint(isBlack ? 26 : 38)}`;
  if (shadow === "strong") return `0 8px 28px ${tint(isBlack ? 42 : 52)}`;
  if (shadow === "glow") return `0 0 18px 2px ${tint(55)}, 0 0 6px ${tint(35)}`;
  return "none";
}

/** What a Surface stands on, unless it is on a Group or on the Header. */
const behindSurfaces = ({ background, dimmedBackground = background }: Palette) => dimmedBackground;

/**
 * What page.css needs to paint a surface. As variables, because properties set on the element would
 * win over custom CSS. Those left out keep the look of the Theme.
 */
export function surfaceVariables(
  surface: ResolvedSurface,
  palette: Palette,
  base = behindSurfaces(palette),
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
    const borderColor =
      surface.borderOpacityInPercent < 100
        ? `color-mix(in srgb, ${reference(surface.borderColor)} ${surface.borderOpacityInPercent}%, transparent)`
        : reference(surface.borderColor);
    variables["--surface-border"] = `${borderInPixels}px ${surface.borderStyle} ${borderColor}`;
  }
  if (radiusInPixels !== undefined) variables["--surface-radius"] = `${radiusInPixels}px`;
  if (shadow !== "none") variables["--surface-shadow"] = shadowValue(shadow, surface.shadowColor);
  return variables as CSSProperties;
}

/**
 * The colors for text on a surface, measured on what is seen when the base shows through it: the
 * background of the Theme under its overlay, or that of the Group.
 */
export function inkOn(
  { color, opacityInPercent }: ResolvedSurface,
  palette: Palette,
  base = behindSurfaces(palette),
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

/**
 * The strongest share of currentColor painted under a server's bar or ring: the bar track is 24%
 * with a 28% inset outline, and the ring track is 26% (in page.css). Clearing 28% keeps both
 * fill-to-track ratios at 3:1 or more, even under browser color-mix rounding.
 */
const meterTrackShare = 0.28;

/**
 * The bars, rings and history columns of a server, which must stand out from both the Surface
 * itself and the track painted on top of it.
 */
export function meterVariables(
  surface: ResolvedSurface,
  palette: Palette,
  base = behindSurfaces(palette),
) {
  const { behind, ink } = inkOn(surface, palette, base);
  const track = mix(behind, ink, meterTrackShare);
  const { primary, error } = palette;
  const [usual, almostFull] = [primary, error].map((color) => meterColor(color, behind, track));
  return {
    ...(usual !== primary && { "--surface-meter": usual }),
    ...(almostFull !== error && { "--surface-meter-full": almostFull }),
  } as CSSProperties;
}

function meterColor(color: string, behind: string, track: string) {
  const clears = (candidate: string) =>
    contrast(candidate, behind) >= 3 && contrast(candidate, track) >= 3;
  if (clears(color)) return color;
  // Move toward the same side as text on this Surface; on mid-tone Surfaces where the track
  // leaves less than 3:1 on that side, move toward the opposite extreme instead.
  const preferred = textOn(behind);
  const target = clears(preferred) ? preferred : preferred === "#ffffff" ? "#000000" : "#ffffff";
  for (let amount = 0.05; amount < 1; amount += 0.05) {
    const candidate = mix(color, target, amount);
    if (clears(candidate)) return candidate;
  }
  return target;
}

/** As #rrggbb, for calculating and for a color field to start from. */
export const colorOf = (color: ResolvedSurface["color"], palette: Palette) =>
  isOfTheme(color) ? palette[color] : color;

/** As #rrggbb, for the shadow color picker to start from. */
export const shadowColorOf = (color: ResolvedSurface["shadowColor"], palette: Palette) =>
  color === "black" ? "#000000" : isShadowThemeColor(color) ? palette[color] : color;

function intendedInk(color: ResolvedSurface["color"], palette: Palette) {
  if (!isOfTheme(color)) return textOn(color);
  return { panel: palette.ink, primary: palette.onPrimary, accent: palette.onAccent }[color];
}

const themeColors = ["panel", "primary", "accent"] as const;
export type ThemeColor = (typeof themeColors)[number];
export const isOfTheme = (color: string): color is ThemeColor =>
  (themeColors as readonly string[]).includes(color);

const shadowThemeColors = ["black", "primary", "accent"] as const;
export type ShadowThemeColor = (typeof shadowThemeColors)[number];
export const isShadowPreset = (color: string): color is ShadowThemeColor =>
  (shadowThemeColors as readonly string[]).includes(color);
const isShadowThemeColor = (color: string): color is "primary" | "accent" =>
  color === "primary" || color === "accent";

/** By name, so that changing the variable in custom CSS also changes the surface. */
const reference = (color: ResolvedSurface["color"]) =>
  isOfTheme(color) ? `var(--varanda-${color})` : color;

const shadowReference = (color: ResolvedSurface["shadowColor"]) =>
  isShadowThemeColor(color) ? `var(--varanda-${color})` : color;
