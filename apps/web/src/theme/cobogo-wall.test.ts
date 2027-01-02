import { cobogoPatterns, defaultCobogoPattern } from "@varanda/contract";
import { expect, test } from "vitest";
import icon from "../../public/icon.svg?raw";
import { cobogoOpenings, symbolUrl } from "./cobogo-block.ts";
import { cobogoWallUrl } from "./cobogo-wall.ts";
import type { Palette } from "./palette.ts";

const openings: Palette["openings"] = [
  ["#100000", "#200000", "#300000"],
  ["#001000", "#002000", "#003000"],
  ["#000010", "#000020", "#000030"],
];

const drawingAt = (url: string) =>
  new DOMParser().parseFromString(
    decodeURIComponent(url.replace("data:image/svg+xml,", "")),
    "image/svg+xml",
  );

test.each(cobogoPatterns)("fills the wall with blocks of the pattern %s", (pattern) => {
  const wall = drawingAt(cobogoWallUrl({ openings }, { pattern, scheme: "light" }));

  const shapes = cobogoOpenings[pattern];
  expect(
    [...wall.querySelectorAll("clipPath > path")].map((path) => path.getAttribute("d")),
  ).toEqual(shapes.map(({ path }) => path));
  expect(wall.querySelectorAll("g > use[href^='#o']")).toHaveLength(3 * 6 * shapes.length);
  const fills = new Set(
    [...wall.querySelectorAll("use[href^='#o']")].map((use) => use.getAttribute("fill")),
  );
  expect(fills).toEqual(new Set(openings.flat()));
});

test("draws the default pattern when none is chosen", () => {
  const scheme = "light";
  expect(cobogoWallUrl({ openings }, { scheme })).toBe(
    cobogoWallUrl({ openings }, { pattern: defaultCobogoPattern, scheme }),
  );
});

test("cuts the first and the last row alike, with the colors centered", () => {
  const wall = drawingAt(cobogoWallUrl({ openings }, { scheme: "dark" }));

  expect(wall.documentElement.getAttribute("viewBox")).toBe("0 25 300 550");
  const places = [...wall.querySelectorAll("svg > g")].map((g) => g.getAttribute("transform"));
  expect(places[0]).toBe("translate(0 0)");
  expect(places.at(-1)).toBe("translate(200 500)");
});

test("keeps the static symbol of the browser tab the same as the default block", () => {
  for (const { path } of cobogoOpenings[defaultCobogoPattern])
    expect(icon).toContain(`d="${path}"`);
  expect(symbolUrl(defaultCobogoPattern)).toBe("/icon.svg");
});

test("draws the symbol of the other patterns", () => {
  const symbol = drawingAt(symbolUrl("catanella"));
  expect(symbol.querySelectorAll("path")).toHaveLength(cobogoOpenings.catanella.length);
});
