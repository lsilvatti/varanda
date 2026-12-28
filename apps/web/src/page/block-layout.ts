import { minimumGroupColumns } from "@varanda/contract";

/**
 * How many Tiles fit on a line of a Group, and how many of them a Banner takes the place of. A
 * Banner needs as many columns as the narrowest Group has. The Tiles are then fitted to the
 * Banners, so that both end at the same edge: a Tile is about one column wide.
 */
export function insideOf(columns: number) {
  const banners = Math.floor(columns / minimumGroupColumns);
  const tilesPerBanner = Math.round(columns / banners);
  return { tiles: banners * tilesPerBanner, tilesPerBanner };
}
