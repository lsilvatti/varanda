import { expect, test } from "vitest";
import { builtInThemes } from "./built-in-themes.ts";
import { contrast } from "./color.ts";
import { createPalette, type Look, type Palette } from "./palette.ts";

const colors = ["#000000", "#ffffff", "#ffee00", "#0f6f67", "#777777", "#ff00aa"];

const looks = (["light", "dark"] as const).flatMap((scheme) =>
  colors.flatMap((primaryColor) =>
    colors.map(
      (accentColor): Look => ({
        scheme,
        primaryColor,
        accentColor,
        background: { kind: "color", color: accentColor },
        blurInPixels: 0,
        headerSurface: {},
        groupSurface: {},
        serviceSurface: {},
        serverSurface: {},
      }),
    ),
  ),
);

function expectReadable(palette: Palette) {
  const { panel, field } = palette;
  for (const background of [panel, field]) {
    expect(contrast(palette.ink, background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(palette.muted, background)).toBeGreaterThanOrEqual(4.5);
  }
  expect(contrast(palette.error, panel)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(palette.control, panel)).toBeGreaterThanOrEqual(3);
  expect(contrast(palette.onPrimary, palette.primary)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(palette.onAccent, palette.accent)).toBeGreaterThanOrEqual(4.5);
}

test("text can be read whatever colors the Administrator chooses", () => {
  for (const look of looks) expectReadable(createPalette(look));
});

test("text can be read in every built-in Theme", () => {
  for (const { palette } of Object.values(builtInThemes)) expectReadable(palette);
});

test("uses custom cobogó opening colors when chosen", () => {
  const palette = createPalette({
    scheme: "dark",
    primaryColor: "#00aaff",
    accentColor: "#ffee00",
    background: {
      kind: "cobogo",
      color: "#112233",
      openingColors: ["#ff0000", "#00ff00", "#0000ff"],
    },
    blurInPixels: 0,
    headerSurface: {},
    groupSurface: {},
    serviceSurface: {},
    serverSurface: {},
  });

  expect(palette.openings.map(([base]) => base)).toEqual(["#ff0000", "#00ff00", "#0000ff"]);
  expectReadable(palette);
});
