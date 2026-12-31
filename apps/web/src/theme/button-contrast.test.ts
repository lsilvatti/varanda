import { readFileSync } from "node:fs";
import { join } from "node:path";
import { builtInThemeIds } from "@varanda/contract";
import { expect, test } from "vitest";
import { builtInThemes } from "./built-in-themes.ts";
import { contrast, mix, textOn } from "./color.ts";

const css = readFileSync(join(import.meta.dirname, "../components/components.css"), "utf8");
const shares = [...css.matchAll(/--tint-share: (\d+)%/g)].map(([, share]) => Number(share) / 100);

test("there is a tint for the pointer and a stronger one for a press", () => {
  expect(shares).toHaveLength(2);
  expect(shares[1]).toBeGreaterThan(shares[0] ?? 1);
});

test.each(builtInThemeIds)("text stays readable on a tinted button in %s", (id) => {
  const { primary, onPrimary, panel, ink, error } = builtInThemes[id].palette;
  for (const share of shares) {
    for (const text of [ink, error]) {
      expect(contrast(text, mix(panel, text, share))).toBeGreaterThanOrEqual(4.5);
    }
    // These two move away from the color of their text.
    for (const [text, fill] of [
      [onPrimary, primary],
      ["#ffffff", "#b93a26"],
    ] as const) {
      const away = textOn(text);
      expect(contrast(text, mix(fill, away, share))).toBeGreaterThanOrEqual(contrast(text, fill));
    }
  }
});
