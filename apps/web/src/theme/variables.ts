import type { ImageBackground, ImageFillMode } from "@varanda/contract";
import { cobogoWallUrl } from "./cobogo-wall.ts";
import { withOpacity } from "./color.ts";
import { createPalette, type Look, type Palette } from "./palette.ts";

/**
 * The variables a Theme sets. People rely on these names in their own CSS, so treat them as a
 * public interface: see docs/wiki/customization.md.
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

/** A layer of its own above the image. CSS takes a color only behind all images, so it is a gradient. */
function overlayImage(overlay: ImageBackground["overlay"]) {
  if (!overlay || overlay.opacityInPercent === 0) return "";
  return `linear-gradient(${withOpacity(overlay.color, overlay.opacityInPercent)} 0 0), `;
}

function wallpaper({ background, scheme }: Look, palette: Palette) {
  if (background.kind === "color") return "none";
  if (background.kind === "gradient") {
    return gradientImage(background);
  }
  if (background.kind === "image") {
    const image = `url("${background.url}") ${imagePlacement[background.fill]}`;
    return overlayImage(background.overlay) + image;
  }
  const wall = cobogoWallUrl(palette, { pattern: background.pattern, scheme });
  // From the middle, so that both sides of the window cut the wall alike.
  return `url("${wall}") repeat-x top center / auto max(100lvh, 40rem)`;
}
