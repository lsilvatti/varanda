import { builtInThemeIds, defaultHeader } from "@varanda/contract";
import { expect, test } from "vitest";
import { builtInThemes } from "../theme/built-in-themes.ts";
import { contrast } from "../theme/color.ts";
import { headerLook } from "./header-look.ts";
import { inkOn, resolveSurface } from "./surface.ts";

const morning = { ...builtInThemes.morning, isBuiltIn: true };

test.each(builtInThemeIds)(
  "%s puts the Header on an opaque panel, where only the search is filled",
  (id) => {
    const theme = builtInThemes[id];
    const { background, partLevels } = headerLook({ ...theme, isBuiltIn: true }, defaultHeader);

    expect(background?.shape).toBe("panel");
    expect(resolveSurface(theme.look.headerSurface, background?.surface ?? {})).toMatchObject({
      color: "panel",
      opacityInPercent: 100,
    });
    expect(resolveSurface(...partLevels("brand")).opacityInPercent).toBe(0);

    const { panel } = theme.palette;
    const search = resolveSurface(...partLevels("search"));
    const { ink, muted, behind } = inkOn(search, theme.palette, panel);
    const towards = theme.look.scheme === "light" ? "#000000" : "#ffffff";
    expect(contrast(behind, towards)).toBeLessThan(contrast(panel, towards));
    for (const text of [ink, muted]) expect(contrast(text, behind)).toBeGreaterThanOrEqual(4.5);
  },
);

test("without the background, each part stands on a Surface of its own again", () => {
  const { background, partLevels } = headerLook(morning, { ...defaultHeader, background: null });

  expect(background).toBeNull();
  expect(resolveSurface(...partLevels("brand")).opacityInPercent).toBe(100);
});

test("a fill chosen for a part is not hidden by the transparency of a built-in Theme", () => {
  const { partLevels } = headerLook(morning, defaultHeader);
  const chosen = { color: "#102030" };

  expect(resolveSurface(...partLevels("brand", chosen), chosen)).toMatchObject({
    color: "#102030",
    opacityInPercent: 100,
  });
  expect(resolveSurface(...partLevels("brand", { shadow: "soft" })).opacityInPercent).toBe(0);
});

test("a Theme of the Administrator has no background until one is chosen", () => {
  const look = { ...builtInThemes.morning.look, headerSurface: { opacityInPercent: 60 } };
  const { background, partLevels } = headerLook(
    { ...morning, look, isBuiltIn: false },
    defaultHeader,
  );

  expect(background).toBeNull();
  expect(resolveSurface(...partLevels("search")).opacityInPercent).toBe(60);
});
