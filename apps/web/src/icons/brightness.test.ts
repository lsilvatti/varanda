import { expect, test } from "vitest";
import { brightnessOf } from "./brightness.ts";

const white = [255, 255, 255, 255];
const black = [0, 0, 0, 255];
const clear = [0, 0, 0, 0];

test.each([
  ["white", [...white, ...white], 1],
  ["black", [...black, ...black], 0],
  ["half of each", [...white, ...black], 0.5],
  ["white around nothing", [...white, ...clear, ...clear], 1],
  ["nothing", clear, 0],
])("the brightness of %s", (_, pixels, expected) => {
  expect(brightnessOf(new Uint8ClampedArray(pixels))).toBeCloseTo(expected);
});
