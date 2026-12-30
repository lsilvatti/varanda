import type { ImageFillMode } from "@varanda/contract";
import { cobogoWallUrl } from "./cobogo-wall.ts";
import { createPalette, type Look, type Palette } from "./palette.ts";

/**
 * The variables a Theme sets. People rely on these names in their own CSS, so treat them as a
 * public interface: see docs/customization.md.
 */
export function themeVariables(look: Look, palette: Palette = createPalette(look)) {
  return {
    "--varanda-background": palette.background,
    "--varanda-wallpaper": wallpaper(look, palette),
    "--varanda-wallpaper-blur": `${look.blurInPixels}px`,
    "--varanda-primary": palette.primary,
    "--varanda-on-primary": palette.onPrimary,
    "--varanda-accent": palette.accent,
    "--varanda-on-accent": palette.onAccent,
    "--varanda-panel": palette.panel,
    "--varanda-field": palette.field,
    "--varanda-ink": palette.ink,
    "--varanda-muted": palette.muted,
    "--varanda-line": palette.line,
    "--varanda-control": palette.control,
    "--varanda-error": palette.error,
  };
}

const imagePlacement: Record<ImageFillMode, string> = {
  cover: "center / cover no-repeat",
  contain: "center / contain no-repeat",
  stretch: "center / 100% 100% no-repeat",
  repeat: "top left repeat",
  center: "center / auto no-repeat",
};

export function gradientImage({
  style,
  angleInDegrees,
  colors,
}: Extract<Look["background"], { kind: "gradient" }>) {
  const stops = colors.join(", ");
  return style === "radial"
    ? `radial-gradient(circle, ${stops})`
    : `linear-gradient(${angleInDegrees}deg, ${stops})`;
}

function wallpaper({ background }: Look, palette: Palette) {
  if (background.kind === "color") return "none";
  if (background.kind === "gradient") {
    return gradientImage(background);
  }
  if (background.kind === "image") {
    return `url("${background.url}") ${imagePlacement[background.fill]}`;
  }
  return `url("${cobogoWallUrl(palette)}") repeat-x top left / auto max(100lvh, 40rem)`;
}
