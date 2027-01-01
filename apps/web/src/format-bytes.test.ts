import type { SizeUnit } from "@varanda/contract";
import { expect, test } from "vitest";
import { formatBytes } from "./format-bytes.ts";

const write = (value: number, options: Intl.NumberFormatOptions) =>
  new Intl.NumberFormat("en", options).format(value);
/** With plain spaces, because which one a browser puts before the unit does not matter here. */
const format = (value: number, options: Parameters<typeof formatBytes>[1]) =>
  formatBytes(value, options, write).replaceAll(/\s/g, " ");

test.each<[SizeUnit, 1000 | 1024, string]>([
  ["automatic", 1024, "16 GB"],
  ["automatic", 1000, "17 GB"],
  ["decimal", 1024, "17 GB"],
  ["binary", 1000, "16 GiB"],
])("counts 16 × 1024³ bytes as %s, usually in steps of %i: %s", (sizeUnit, usualStep, text) => {
  expect(format(16 * 1024 ** 3, { sizeUnit, usualStep })).toBe(text);
});

test.each<[number, SizeUnit, string]>([
  [0, "decimal", "0 kB/s"],
  [640, "decimal", "0.6 kB/s"],
  [12_500_000, "decimal", "13 MB/s"],
  [0, "binary", "0 KiB/s"],
  [1_572_864, "binary", "1.5 MiB/s"],
])("writes a speed of %i as %s: %s", (value, sizeUnit, text) => {
  expect(format(value, { sizeUnit, isPerSecond: true, skipsBytes: true })).toBe(text);
});

test("stays within the units it knows", () => {
  expect(format(0, { sizeUnit: "binary" })).toBe("0 B");
  expect(format(0.5, { sizeUnit: "binary" })).toBe("0.5 B");
  expect(format(3 * 1024 ** 6, { sizeUnit: "binary" })).toBe("3,072 PiB");
});
