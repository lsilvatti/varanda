import type { ImageFillMode } from "@varanda/contract";
import { expect, test } from "vitest";
import type { Look } from "./palette.ts";
import { themeVariables } from "./variables.ts";

const base: Omit<Look, "background"> = {
  scheme: "light",
  primaryColor: "#0f6f67",
  accentColor: "#a5d5ee",
  blurInPixels: 0,
  headerSurface: {},
  groupSurface: {},
  serviceSurface: {},
  serverSurface: {},
};

test("uses chosen cobogó opening colors in the generated wall SVG", () => {
  const variables = themeVariables({
    ...base,
    background: {
      kind: "cobogo",
      color: "#112233",
      openingColors: ["#aa1122", "#33bb44", "#5566cc"],
    },
  });

  expect(variables["--varanda-background"]).toBe("#112233");
  const svg = decodeURIComponent(variables["--varanda-wallpaper"]);
  expect(svg).toContain("#aa1122");
  expect(svg).toContain("#33bb44");
  expect(svg).toContain("#5566cc");
});

test("builds linear and radial gradient wallpapers", () => {
  const linear = themeVariables({
    ...base,
    background: {
      kind: "gradient",
      style: "linear",
      angleInDegrees: 135,
      colors: ["#112233", "#445566", "#778899"],
    },
  });
  expect(linear["--varanda-background"]).toBe("#112233");
  expect(linear["--varanda-wallpaper"]).toBe("linear-gradient(135deg, #112233, #445566, #778899)");

  const radial = themeVariables({
    ...base,
    background: {
      kind: "gradient",
      style: "radial",
      angleInDegrees: 0,
      colors: ["#ffaa00", "#220044"],
    },
  });
  expect(radial["--varanda-background"]).toBe("#ffaa00");
  expect(radial["--varanda-wallpaper"]).toBe("radial-gradient(circle, #ffaa00, #220044)");
});

test("maps each image fill mode to its CSS background placement and optional backdrop color", () => {
  const expected: Record<ImageFillMode, string> = {
    cover: 'url("/api/images/1") center / cover no-repeat',
    contain: 'url("/api/images/1") center / contain no-repeat',
    stretch: 'url("/api/images/1") center / 100% 100% no-repeat',
    repeat: 'url("/api/images/1") top left repeat',
    center: 'url("/api/images/1") center / auto no-repeat',
  };

  for (const [fill, wallpaper] of Object.entries(expected) as [ImageFillMode, string][]) {
    const variables = themeVariables({
      ...base,
      background: { kind: "image", url: "/api/images/1", fill, color: "#123456" },
    });
    expect(variables["--varanda-wallpaper"]).toBe(wallpaper);
    expect(variables["--varanda-background"]).toBe("#123456");
  }
});

test("lays the overlay of an image over it, in any fill mode", () => {
  const wallpaperWith = (opacityInPercent: number) =>
    themeVariables({
      ...base,
      background: {
        kind: "image",
        url: "/api/images/1",
        fill: "contain",
        color: "#123456",
        overlay: { color: "#102030", opacityInPercent },
      },
    })["--varanda-wallpaper"];

  expect(wallpaperWith(40)).toBe(
    'linear-gradient(rgb(16 32 48 / 40%) 0 0), url("/api/images/1") center / contain no-repeat',
  );
  expect(wallpaperWith(0)).toBe('url("/api/images/1") center / contain no-repeat');
});
