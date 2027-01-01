import { minimumBlockColumns, pageColumns } from "@varanda/contract";
import type { CSSProperties } from "react";

/**
 * How many Tiles fit on a line of a Group, and how many of them a Banner takes the place of. A
 * Banner needs as many columns as the narrowest Group has. The Tiles are then fitted to the
 * Banners, so that both end at the same edge.
 */
export function insideOf(columns: number, tilesPerColumn = 1) {
  const banners = Math.floor(columns / minimumBlockColumns);
  const tilesPerBanner = Math.floor((columns * tilesPerColumn) / banners);
  return { tiles: banners * tilesPerBanner, tilesPerBanner };
}

export const headingId = (blockId: string) => `block-${blockId}`;

/** The wider the columns, the more Tiles they hold, so that a Tile keeps its size. */
export const tilesPerColumn = { "": 1, "-1": 1.5, "-2": 2, "-3": 3 };

const isNearlyFull = (columns: number) => columns >= pageColumns * 0.75;
/** On a medium screen, where a Block takes half of the width or all of it. */
export const mediumColumns = (columns: number) => (isNearlyFull(columns) ? 6 : 3);

/** On a medium screen a Block takes half of the width, or all of it when it is nearly that wide. */
export function blockStyle(columns: number) {
  const medium = insideOf(mediumColumns(columns));
  const wide = Object.entries(tilesPerColumn).flatMap(([suffix, tilesPerColumn]) => {
    const { tiles, tilesPerBanner } = insideOf(columns, tilesPerColumn);
    return [
      [`--wide-tiles${suffix}`, tiles],
      [`--wide-banner${suffix}`, tilesPerBanner],
    ];
  });
  return {
    "--wide-span": columns,
    "--medium-span": isNearlyFull(columns) ? 2 : 1,
    "--medium-tiles": medium.tiles,
    "--medium-banner": medium.tilesPerBanner,
    ...Object.fromEntries(wide),
  } as CSSProperties;
}
