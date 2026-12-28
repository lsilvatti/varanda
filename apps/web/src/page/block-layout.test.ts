import { expect, test } from "vitest";
import { insideOf } from "./block-layout.ts";

test.each([
  // columns of the Group, Tiles on a line, Banners on a line
  [3, 3, 1],
  [4, 4, 1],
  [5, 5, 1],
  [6, 6, 2],
  [7, 8, 2],
  [8, 8, 2],
  [9, 9, 3],
  [10, 9, 3],
  [11, 12, 3],
  [12, 12, 4],
])("a Group of %s columns has %s Tiles or %s Banners on a line", (columns, tiles, banners) => {
  const inside = insideOf(columns);
  expect([inside.tiles, inside.tiles / inside.tilesPerBanner]).toEqual([tiles, banners]);
});
