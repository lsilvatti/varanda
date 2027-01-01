import { describe, expect, test } from "vitest";
import {
  type FigureValue,
  formatFigureValue as format,
  formatProgressPercent,
} from "./format-figure.ts";

const formatFigureValue = (figure: FigureValue, language: string) =>
  format(figure, language, "automatic");

describe("formatFigureValue", () => {
  test("returns an en-dash when value is null", () => {
    expect(formatFigureValue({ unit: "number", value: null }, "en")).toBe("–");
    expect(formatFigureValue({ unit: "bytes", value: null }, "pt")).toBe("–");
    expect(formatFigureValue({ unit: "text", value: null }, "en")).toBe("–");
  });

  test("returns text values as-is", () => {
    expect(formatFigureValue({ unit: "text", value: "v5.2.0" }, "en")).toBe("v5.2.0");
  });

  test("formats localized numbers in EN and PT", () => {
    expect(formatFigureValue({ unit: "number", value: 1234 }, "en")).toBe("1,234");
    expect(formatFigureValue({ unit: "number", value: 1234 }, "pt")).toBe("1.234");
    expect(formatFigureValue({ unit: "number", value: 3.5 }, "en")).toBe("3.5");
    expect(formatFigureValue({ unit: "number", value: 3.5 }, "pt")).toBe("3,5");
  });

  test("formats percentage and fraction values", () => {
    expect(formatFigureValue({ unit: "percentage", value: 45 }, "en")).toBe("45%");
    expect(formatFigureValue({ unit: "percentage", value: 7.5 }, "en")).toBe("7.5%");
    expect(formatFigureValue({ unit: "percentage", value: 7.5 }, "pt")).toBe("7,5%");
    expect(formatFigureValue({ unit: "fraction", value: 0.5 }, "en")).toBe("50%");
    expect(formatFigureValue({ unit: "fraction", value: 0.075 }, "pt")).toBe("7,5%");
  });

  test("shows 100% only from 100 up", () => {
    expect(formatFigureValue({ unit: "percentage", value: 99.9 }, "en")).toBe("99%");
    expect(formatFigureValue({ unit: "fraction", value: 0.999 }, "pt")).toBe("99%");
    expect(formatFigureValue({ unit: "percentage", value: 98.7 }, "en")).toBe("99%");
    expect(formatFigureValue({ unit: "fraction", value: 1 }, "en")).toBe("100%");
    expect(formatFigureValue({ unit: "percentage", value: 150 }, "en")).toBe("150%");
  });

  test("formats bytes and bytes-per-second including zero", () => {
    expect(formatFigureValue({ unit: "bytes", value: 0 }, "en")).toBe("0 byte");
    expect(formatFigureValue({ unit: "bytes", value: 1_500_000 }, "en")).toBe("1.5 MB");
    expect(formatFigureValue({ unit: "bytes", value: 1_500_000 }, "pt")).toBe("1,5 MB");
    expect(formatFigureValue({ unit: "bytes-per-second", value: 0 }, "en")).toBe("0 byte/s");
    expect(formatFigureValue({ unit: "bytes-per-second", value: 12_500_000 }, "en")).toBe(
      "13 MB/s",
    );
    expect(formatFigureValue({ unit: "bytes-per-second", value: 2_500_000 }, "pt")).toBe(
      "2,5 MB/s",
    );
  });

  test("follows the unit of sizes chosen in the Settings", () => {
    const mebibyte = 1024 ** 2;
    expect(format({ unit: "bytes", value: mebibyte }, "en", "binary")).toBe("1\u00a0MiB");
    expect(format({ unit: "bytes-per-second", value: mebibyte }, "en", "binary")).toBe(
      "1\u00a0MiB/s",
    );
  });

  test("formats duration as compact two-part units like 2h 15m", () => {
    expect(formatFigureValue({ unit: "duration", value: 0 }, "en")).toBe("0s");
    expect(formatFigureValue({ unit: "duration", value: 45 }, "en")).toBe("45s");
    expect(formatFigureValue({ unit: "duration", value: 120 }, "en")).toBe("2m");
    expect(formatFigureValue({ unit: "duration", value: 135 }, "en")).toBe("2m 15s");
    expect(formatFigureValue({ unit: "duration", value: 8100 }, "en")).toBe("2h 15m");
    expect(formatFigureValue({ unit: "duration", value: 7200 }, "en")).toBe("2h");
    expect(formatFigureValue({ unit: "duration", value: 90_000 }, "en")).toBe("1d 1h");
    expect(formatFigureValue({ unit: "duration", value: 8100 }, "pt")).toBe("2 h 15 min");
  });
});

describe("formatProgressPercent", () => {
  test("clamps to 0–100 and formats localized percentage", () => {
    expect(formatProgressPercent(0, "en")).toBe("0%");
    expect(formatProgressPercent(42.4, "en")).toBe("42%");
    expect(formatProgressPercent(7.5, "pt")).toBe("7,5%");
    expect(formatProgressPercent(120, "en")).toBe("100%");
    expect(formatProgressPercent(-5, "en")).toBe("0%");
  });

  test("shows 100% only when the item is complete", () => {
    expect(formatProgressPercent(99.5, "en")).toBe("99%");
    expect(formatProgressPercent(99.99, "pt")).toBe("99%");
    expect(formatProgressPercent(100, "en")).toBe("100%");
  });
});
