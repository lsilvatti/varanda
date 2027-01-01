import type { ServiceSize } from "@varanda/contract";
import type { CSSProperties } from "react";
import { insideOf, mediumColumns, tilesPerColumn } from "./block-layout.ts";

/**
 * How a Service is drawn, which is all that its place depends on. "figures" is a Medium Banner
 * without a list to show.
 */
export type Shape = ServiceSize | "tile" | "figures";

/** Where a Service goes in its Group. Lines count from 1, and the columns are those of Tiles. */
export type Place = {
  row: number;
  column: number;
  rows: number;
  columns: number;
  /** Where the next one is: below it, or at its side. */
  flow: "beside" | "stacked";
};

type Grid = { banners: number; tilesPerBanner: number };

/** A Banner, or the Tiles that share the place of one. Its width is counted in Banners. */
type Unit = { width: number; rows: number; tiles: number };
type Spot = { unit: Unit; row: number; column: number; flow: Place["flow"] };
/** Services side by side, and one line of them below the other. */
type Line = { top: number; rows: number; width: number; units: Unit[] };
type Column = { left: number; width: number; lines: Line[] };
type Band = { spots: Spot[]; rows: number; next: number };

/** Two Small ones are as tall as the figures, so that they fit beside them and beside a list. */
const spans: Record<Exclude<Shape, "tile">, { width: number; rows: number }> = {
  small: { width: 1, rows: 1 },
  figures: { width: 1, rows: 2 },
  medium: { width: 1, rows: 3 },
  large: { width: 1, rows: 4 },
  wide: { width: 2, rows: 3 },
};
const bandHeights = [1, 2, 3, 4];

/**
 * Fills the Group in bands. Inside each, Services go down a column and then on to the next, so that
 * short ones stand beside a tall one and the order is never changed. The bands are those that take
 * the fewest rows.
 */
export function placesOf(shapes: Shape[], grid: Grid): Place[] {
  const units = unitsOf(shapes, grid);
  let top = 1;
  return bandsOf(units, grid.banners).flatMap(({ spots, rows }) => {
    const places = spots.flatMap((spot) => placesIn(spot, top, grid));
    top += rows;
    return places;
  });
}

function unitsOf(shapes: Shape[], { banners, tilesPerBanner }: Grid): Unit[] {
  const units: Unit[] = [];
  for (const shape of shapes) {
    const last = units.at(-1);
    if (shape !== "tile") {
      const { width, rows } = spans[shape];
      units.push({ width: Math.min(width, banners), rows, tiles: 0 });
    } else if (last && last.tiles > 0 && last.tiles < tilesPerBanner) {
      last.tiles += 1;
    } else {
      units.push({ width: 1, rows: 1, tiles: 1 });
    }
  }
  return units;
}

/** Looks from the last Service back, so that each way of going on is worked out only once. */
function bandsOf(units: Unit[], banners: number): Band[] {
  const best: { rows: number; bands: Band[] }[] = [];
  best[units.length] = { rows: 0, bands: [] };
  for (let from = units.length - 1; from >= 0; from--) {
    for (const height of bandHeights) {
      const band = bandFrom(units, from, height, banners);
      const rest = best[band.next];
      if (band.spots.length === 0 || !rest) continue;
      const rows = band.rows + rest.rows;
      // On a tie, the lower one, which comes first.
      if (rows < (best[from]?.rows ?? Number.POSITIVE_INFINITY)) {
        best[from] = { rows, bands: [band, ...rest.bands] };
      }
    }
  }
  return best[0]?.bands ?? [];
}

/** As many Services as fit in a band of this height. */
function bandFrom(units: Unit[], from: number, height: number, banners: number): Band {
  const columns: Column[] = [];
  let next = from;
  for (const unit of units.slice(from)) {
    if (!addTo(columns, unit, height, banners)) break;
    next += 1;
  }
  const bottoms = columns.map(bottomOf);
  return { spots: columns.flatMap(spotsIn), rows: Math.max(0, ...bottoms), next };
}

function addTo(columns: Column[], unit: Unit, height: number, banners: number): boolean {
  if (unit.rows > height) return false;
  const column = columns.at(-1);
  const line = column?.lines.at(-1);
  if (column && line?.rows === unit.rows && line.width + unit.width <= column.width) {
    line.units.push(unit);
    line.width += unit.width;
    return true;
  }
  if (column && unit.width <= column.width && bottomOf(column) + unit.rows <= height) {
    column.lines.push(lineOf(unit, bottomOf(column)));
    return true;
  }
  const left = column ? column.left + column.width : 0;
  if (left + unit.width > banners) return false;
  columns.push({ left, width: unit.width, lines: [lineOf(unit, 0)] });
  return true;
}

const lineOf = (unit: Unit, top: number): Line => ({
  top,
  rows: unit.rows,
  width: unit.width,
  units: [unit],
});

function bottomOf({ lines }: Column) {
  const last = lines.at(-1);
  return last ? last.top + last.rows : 0;
}

const spotsIn = ({ left, lines }: Column): Spot[] =>
  lines.flatMap(({ top, units }) => {
    const flow = lines.length > 1 && units.length === 1 ? "stacked" : "beside";
    let column = left;
    return units.map((unit) => {
      const spot: Spot = { unit, row: top, column, flow };
      column += unit.width;
      return spot;
    });
  });

function placesIn({ unit, row, column, flow }: Spot, top: number, { tilesPerBanner }: Grid) {
  const first: Place = {
    row: top + row,
    column: column * tilesPerBanner + 1,
    rows: unit.rows,
    columns: unit.width * tilesPerBanner,
    flow,
  };
  if (unit.tiles === 0) return [first];
  return Array.from(
    { length: unit.tiles },
    (_, index): Place => ({
      ...first,
      column: first.column + index,
      columns: 1,
      flow: "beside",
    }),
  );
}

/** For each Service, its place at every width, as the variables that page.css chooses from. */
export function gridStyles(shapes: Shape[], columns: number): CSSProperties[] {
  const widths = [
    { name: "--medium", suffix: "", inside: insideOf(mediumColumns(columns)) },
    ...Object.entries(tilesPerColumn).map(([suffix, tilesPerColumn]) => ({
      name: "--wide",
      suffix,
      inside: insideOf(columns, tilesPerColumn),
    })),
  ].map(({ name, suffix, inside: { tiles, tilesPerBanner } }) => ({
    name,
    suffix,
    places: placesOf(shapes, { banners: tiles / tilesPerBanner, tilesPerBanner }),
  }));
  return shapes.map(
    (_, index) =>
      Object.fromEntries(
        widths.flatMap(({ name, suffix, places }) => {
          const place = places[index];
          if (!place) return [];
          const { row, column, rows, columns, flow } = place;
          return [
            [`${name}-area${suffix}`, `${row} / ${column} / span ${rows} / span ${columns}`],
            [`${name}-flow${suffix}`, flow],
          ];
        }),
      ) as CSSProperties,
  );
}
