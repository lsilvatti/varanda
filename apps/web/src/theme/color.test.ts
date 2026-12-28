import { expect, test } from "vitest";
import { contrast, mix, readable } from "./color.ts";

test("mixes two colors", () => {
  expect(mix("#000000", "#ffffff", 0)).toBe("#000000");
  expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
  expect(mix("#ff0000", "#0000ff", 1)).toBe("#0000ff");
});

test("measures contrast as WCAG does", () => {
  expect(contrast("#000000", "#ffffff")).toBe(21);
  expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
});

test("changes a color only as much as reading it requires", () => {
  expect(readable("#12343b", "#ffffff", 4.5)).toBe("#12343b");
  expect(contrast(readable("#ffee00", "#ffffff", 4.5), "#ffffff")).toBeGreaterThanOrEqual(4.5);
  expect(contrast(readable("#111111", "#000000", 4.5), "#000000")).toBeGreaterThanOrEqual(4.5);
});
