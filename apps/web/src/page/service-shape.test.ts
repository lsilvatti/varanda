import { expect, test } from "vitest";
import { shapeOf } from "./service-shape.ts";

const banner = { shownAs: "banner" as const, integration: { hiddenFigures: [] as string[] } };
const report = (figures: string[], hasRows: boolean | null = null) => ({ figures, hasRows });
const four = ["a", "b", "c", "d"];

test.each([
  ["as many figures as there can be", report(four), "figures"],
  ["an empty list", report(four, false), "figures"],
  ["two figures, which always fit on a line", report(["a", "b"]), "few-figures"],
  ["a list with something in it", report(four, true), "medium"],
  ["nothing below its name", report([], false), "small"],
])("a Medium Banner with %s is no taller than that", (_, report, shape) => {
  expect(shapeOf(banner, "medium", "list", report)).toBe(shape);
});

test("does not count what the Service hides", () => {
  const service = { ...banner, integration: { hiddenFigures: ["c", "d"], hidesList: true } };
  expect(shapeOf(service, "medium", "figures", report(four, true))).toBe("few-figures");
});

test("before any answer, goes by what the Integration can show", () => {
  expect(shapeOf(banner, "medium", "figures", undefined)).toBe("figures");
  expect(shapeOf(banner, "medium", "list", undefined)).toBe("medium");
});

test("the other sizes and the Tiles are always the same", () => {
  expect(shapeOf(banner, "large", "list", report(four, false))).toBe("large");
  expect(shapeOf(banner, "wide", "list", report(four, false))).toBe("wide");
  expect(shapeOf({ ...banner, shownAs: "tile" }, "small", "none", undefined)).toBe("tile");
});
