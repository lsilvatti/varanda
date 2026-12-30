import { expect, test } from "vitest";
import { builtInThemes } from "../theme/built-in-themes.ts";
import { contrast, mix } from "../theme/color.ts";
import { createPalette } from "../theme/palette.ts";
import { inkOn, meterVariables, resolveSurface, surfaceVariables } from "./surface.ts";

const { palette } = builtInThemes.morning;
const variablesOf = (...levels: Parameters<typeof resolveSurface>) =>
  surfaceVariables(resolveSurface(...levels), palette);

test("each level changes only what it sets, and leaves the rest to the one above", () => {
  const theme = { opacityInPercent: 60, blurInPercent: 50 };
  const group = { opacityInPercent: 80, shadow: "soft" } as const;
  expect(resolveSurface(theme, group, { color: "accent" })).toMatchObject({
    color: "accent",
    opacityInPercent: 80,
    blurInPercent: 50,
    shadow: "soft",
  });
});

test("sets nothing when nothing was chosen, so that custom CSS keeps deciding", () => {
  expect(variablesOf({}, {}, {})).toEqual({});
});

test("corners follow the page until a radius is chosen, and none at all is a choice too", () => {
  expect(variablesOf({ radiusInPixels: 12 }, { radiusInPixels: 0 })).toEqual({
    "--surface-radius": "0px",
  });
});

test("blurs only what can be seen through", () => {
  expect(variablesOf({ blurInPercent: 50 })).toEqual({});
  expect(variablesOf({ blurInPercent: 50, opacityInPercent: 90 })).toMatchObject({
    "--surface-blur": "blur(20px)",
  });
});

test.each(["#000000", "#ffffff", "#777777", "#ffee00", "panel", "primary", "accent"] as const)(
  "text can be read on %s, also when the background of the Theme shows through",
  (color) => {
    for (const opacityInPercent of [100, 70, 40, 10, 0]) {
      const { ink, muted, behind } = inkOn(resolveSurface({ color, opacityInPercent }), palette);
      expect(contrast(ink, behind)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(muted, behind)).toBeGreaterThanOrEqual(4.5);
    }
  },
);

test("text on a Service that is seen through is measured on the background of its Group", () => {
  const group = inkOn(resolveSurface({ color: "#102a43" }), palette).behind;
  const service = resolveSurface({ color: "#ffffff", opacityInPercent: 15 });
  expect(inkOn(service, palette, group).ink).toBe("#ffffff");
  expect(surfaceVariables(service, palette, group)).toMatchObject({ "--surface-ink": "#ffffff" });
});

test("text is measured on the image as its overlay leaves it", () => {
  const paletteWith = (overlay?: { color: string; opacityInPercent: number }) =>
    createPalette({
      ...builtInThemes.morning.look,
      background: {
        kind: "image",
        url: "/api/images/1",
        fill: "cover",
        color: "#ffffff",
        ...(overlay && { overlay }),
      },
    });
  const seenThrough = resolveSurface({ opacityInPercent: 0 });
  const dimmed = paletteWith({ color: "#000000", opacityInPercent: 80 });

  expect(inkOn(seenThrough, paletteWith()).behind).toBe("#ffffff");
  expect(inkOn(seenThrough, dimmed)).toMatchObject({ ink: "#ffffff", behind: "#333333" });
  expect(surfaceVariables(seenThrough, dimmed)).toMatchObject({ "--surface-ink": "#ffffff" });
  // The color behind the image stays as chosen, because the overlay is painted over it.
  expect(dimmed.background).toBe("#ffffff");
});

test("keeps the text color of the Theme where it can be read", () => {
  expect(inkOn(resolveSurface({ opacityInPercent: 50 }), palette)).toEqual({
    ink: palette.ink,
    muted: palette.muted,
    behind: mix(palette.background, palette.panel, 0.5),
  });
});

test("builds border style and opacity into --surface-border", () => {
  expect(
    variablesOf({
      borderInPixels: 2,
      borderStyle: "dashed",
      borderColor: "accent",
      borderOpacityInPercent: 60,
    }),
  ).toEqual({
    "--surface-border": "2px dashed color-mix(in srgb, var(--varanda-accent) 60%, transparent)",
  });
});

test("builds colored shadows and glow into --surface-shadow", () => {
  expect(variablesOf({ shadow: "soft" })).toEqual({
    "--surface-shadow": "0 1px 5px rgb(0 0 0 / 0.18)",
  });
  expect(variablesOf({ shadow: "medium", shadowColor: "primary" })).toEqual({
    "--surface-shadow": "0 4px 14px color-mix(in srgb, var(--varanda-primary) 38%, transparent)",
  });
  expect(variablesOf({ shadow: "glow", shadowColor: "#ff00aa" })).toEqual({
    "--surface-shadow":
      "0 0 18px 2px color-mix(in srgb, #ff00aa 55%, transparent), 0 0 6px color-mix(in srgb, #ff00aa 35%, transparent)",
  });
});

test("leaves the four built-in Themes untouched on their default panel Surface", () => {
  for (const { palette: builtIn } of Object.values(builtInThemes)) {
    expect(meterVariables(resolveSurface({}), builtIn)).toEqual({});
  }
});

test("keeps server bars, rings and history at 3:1 or more on Primary, Accent and custom Surfaces", () => {
  const lightCustom = createPalette({
    ...builtInThemes.morning.look,
    scheme: "light",
    primaryColor: "#0b6e66",
    accentColor: "#c0562b",
  });
  const darkCustom = createPalette({
    ...builtInThemes.night.look,
    scheme: "dark",
    primaryColor: "#5fd0c2",
    accentColor: "#c0562b",
  });
  const palettes = [
    ...Object.values(builtInThemes).map((theme) => theme.palette),
    lightCustom,
    darkCustom,
  ];
  const colors = [
    "panel",
    "primary",
    "accent",
    "#000000",
    "#ffffff",
    "#757575",
    "#767676",
    "#2563eb",
  ] as const;

  for (const current of palettes) {
    for (const color of colors) {
      for (const opacityInPercent of [100, 50, 0]) {
        const surface = resolveSurface({ color, opacityInPercent });
        const { behind, ink } = inkOn(surface, current);
        const variables = meterVariables(surface, current) as Record<string, string>;
        const usual = variables["--surface-meter"] ?? current.primary;
        const almostFull = variables["--surface-meter-full"] ?? current.error;
        const barTrack = mix(behind, ink, 0.24);
        const ringTrack = mix(behind, ink, 0.26);

        for (const fill of [usual, almostFull]) {
          expect(contrast(fill, behind)).toBeGreaterThanOrEqual(3);
          expect(contrast(fill, barTrack)).toBeGreaterThanOrEqual(3);
          expect(contrast(fill, ringTrack)).toBeGreaterThanOrEqual(3);
        }
      }
    }
  }
});
