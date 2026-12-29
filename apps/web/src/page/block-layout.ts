import { minimumGroupColumns } from "@varanda/contract";

/**
 * How many Tiles fit on a line of a Group, and how many of them a Banner takes the place of. A
 * Banner needs as many columns as the narrowest Group has. The Tiles are then fitted to the
 * Banners, so that both end at the same edge.
 */
export function insideOf(columns: number, tilesPerColumn = 1) {
  const banners = Math.floor(columns / minimumGroupColumns);
  const tilesPerBanner = Math.floor((columns * tilesPerColumn) / banners);
  return { tiles: banners * tilesPerBanner, tilesPerBanner };
}
