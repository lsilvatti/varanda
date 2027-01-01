import { describe, expect, test } from "vitest";
import { gridStyles, type Place, placesOf, type Shape } from "./service-grid.ts";

const tilesPerBanner = 3;
/** Row, column, rows and columns, counted in Banners. */
const at = (shapes: Shape[], banners = 4) =>
  placesOf(shapes, { banners, tilesPerBanner }).map(({ row, column, rows, columns }) => [
    row,
    (column - 1) / tilesPerBanner + 1,
    rows,
    columns / tilesPerBanner,
  ]);
const flows = (shapes: Shape[]) =>
  placesOf(shapes, { banners: 4, tilesPerBanner }).map(({ flow }) => flow);

describe("the places of Services, in half rows", () => {
  test("Small Banners stack beside tall ones", () => {
    const shapes: Shape[] = ["small", "small", "large", "large", "large"];
    expect(at(shapes)).toEqual([
      [1, 1, 2, 1],
      [3, 1, 2, 1],
      [1, 2, 8, 1],
      [1, 3, 8, 1],
      [1, 4, 8, 1],
    ]);
    expect(flows(shapes)).toEqual(["stacked", "stacked", "beside", "beside", "beside"]);
  });

  test("Small Banners alone stay in lines", () => {
    const shapes: Shape[] = ["small", "small", "small", "small", "small"];
    expect(at(shapes)).toEqual([
      [1, 1, 2, 1],
      [1, 2, 2, 1],
      [1, 3, 2, 1],
      [1, 4, 2, 1],
      [3, 1, 2, 1],
    ]);
    expect(new Set(flows(shapes))).toEqual(new Set(["beside"]));
  });

  test("Banners with only figures take no more than they need", () => {
    expect(at(["figures", "figures", "figures", "figures", "small"])).toEqual([
      [1, 1, 3, 1],
      [1, 2, 3, 1],
      [1, 3, 3, 1],
      [1, 4, 3, 1],
      [4, 1, 2, 1],
    ]);
    expect(at(["figures", "figures", "figures", "small", "small"])).toEqual([
      [1, 1, 3, 1],
      [1, 2, 3, 1],
      [1, 3, 3, 1],
      [1, 4, 2, 1],
      [3, 4, 2, 1],
    ]);
  });

  test("narrower ones go side by side below a Wide one", () => {
    const shapes: Shape[] = ["wide", "small", "small", "large"];
    expect(at(shapes)).toEqual([
      [1, 1, 4, 2],
      [5, 1, 2, 1],
      [5, 2, 2, 1],
      [1, 3, 8, 1],
    ]);
    expect(flows(shapes)).toEqual(["stacked", "beside", "beside", "beside"]);
  });

  test("a Wide one is a Medium one where a single Banner fits", () => {
    expect(at(["wide"], 1)).toEqual([[1, 1, 4, 1]]);
  });

  test("Tiles in a row share the place of a Banner", () => {
    const columnsOf = (shapes: Shape[]) =>
      placesOf(shapes, { banners: 4, tilesPerBanner }).map(({ row, column }) => [row, column]);
    expect(columnsOf(["tile", "tile", "tile", "tile"])).toEqual([
      [1, 1],
      [1, 2],
      [1, 3],
      [1, 4],
    ]);
    expect(columnsOf(["tile", "small", "tile"])).toEqual([
      [1, 1],
      [1, 4],
      [1, 7],
    ]);
  });

  test("no Services take no places", () => {
    expect(at([])).toEqual([]);
  });

  test.each([1, 2, 4])(
    "with %s Banners on a line, nothing overlaps or changes order",
    (banners) => {
      for (const shapes of listsOf(5)) {
        const places = placesOf(shapes, { banners, tilesPerBanner });
        const taken = new Set<string>();
        for (const place of places) {
          expect(place.column + place.columns - 1).toBeLessThanOrEqual(banners * tilesPerBanner);
          for (const cell of cellsOf(place)) {
            if (taken.has(cell)) throw new Error(`${shapes} overlap`);
            taken.add(cell);
          }
        }
        for (const [index, next] of places.entries()) {
          const before = places[index - 1];
          // Whatever comes later is further right, or lower.
          if (before && next.row < before.row && next.column <= before.column) {
            throw new Error(`${shapes} change order`);
          }
        }
      }
    },
  );
});

test("hands a place over for each width that the styles know", () => {
  const [small, large] = gridStyles(["small", "large"], 12);
  expect(small).toMatchObject({ "--area-69": "1 / 1 / span 2 / span 3" });
  expect(large).toMatchObject({
    "--area-35": "1 / 4 / span 8 / span 3",
    "--area-69": "1 / 4 / span 8 / span 3",
    "--area-136": "1 / 7 / span 8 / span 6",
    "--flow-69": "beside",
  });
});

test.each([
  // columns of the Group, the widths where all the figures fit on one line
  [3, [49, 98, 136, 196]],
  [4, [49, 74, 83, 98, 136, 196]],
  [8, [49, 69, 74, 83, 98, 136, 196]],
  [12, [49, 98, 136, 196]],
])("in a Group of %s columns, figures need two lines at some widths", (columns, onOneLine) => {
  const [many] = gridStyles(["figures"], columns);
  const [few] = gridStyles(["few-figures"], columns);
  const rowsAt = (place: object | undefined, width: number) =>
    (place as Record<string, string>)[`--area-${width}`]?.split(" / ")[2];
  for (const width of [35, 49, 69, 74, 83, 98, 136, 196]) {
    expect(rowsAt(many, width), `${width}`).toBe(onOneLine.includes(width) ? "span 3" : "span 4");
    expect(rowsAt(few, width)).toBe("span 3");
  }
});

/** Every list of up to so many Services. */
function listsOf(length: number): Shape[][] {
  if (length === 0) return [[]];
  const shorter = listsOf(length - 1);
  const shapes: Shape[] = ["tile", "small", "figures", "medium", "large", "wide"];
  const longest = shorter.filter((list) => list.length === length - 1);
  return [...shorter, ...longest.flatMap((list) => shapes.map((shape) => [...list, shape]))];
}

function cellsOf({ row, column, rows, columns }: Place) {
  return Array.from(
    { length: rows * columns },
    (_, index) => `${row + Math.floor(index / columns)} ${column + (index % columns)}`,
  );
}
