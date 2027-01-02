import type { Header, HeaderPartKind, Surface } from "@varanda/contract";
import type { useCurrentTheme } from "../theme/use-appearance.ts";

type Theme = Pick<ReturnType<typeof useCurrentTheme>, "look" | "palette" | "isBuiltIn">;

/** Enough to tell the search from the panel: darker in a light Theme and lighter in a dark one. */
const searchOpacityInPercent = 8;

/**
 * The background of the Header, and what its parts inherit. Until the Administrator chooses
 * otherwise, the built-in Themes put the whole Header on one opaque panel, where only the search has
 * a fill of its own.
 */
export function headerLook(
  { look, palette, isBuiltIn }: Theme,
  { background: chosen, partSurface }: Header,
) {
  const usual: Header["background"] = isBuiltIn ? { shape: "panel", surface: {} } : null;
  const background = chosen === undefined ? usual : chosen;
  return {
    background,
    /** From the general to the specific, up to the look of all parts. */
    partLevels: (kind?: string, own: Surface = {}): Surface[] => {
      // A chosen color would stay out of sight under the transparency of the Theme.
      const hasFill = [partSurface, own].some(
        ({ color, opacityInPercent }) => color !== undefined || opacityInPercent !== undefined,
      );
      if (!isBuiltIn || !background || hasFill) return [look.headerSurface, partSurface];
      const isSearch = kind === ("search" satisfies HeaderPartKind);
      const fill: Surface = isSearch
        ? { color: palette.ink, opacityInPercent: searchOpacityInPercent }
        : { opacityInPercent: 0 };
      return [look.headerSurface, fill, partSurface];
    },
  };
}
