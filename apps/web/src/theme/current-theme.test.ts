import type { Appearance, Theme } from "@varanda/contract";
import { expect, test } from "vitest";
import { currentTheme } from "./current-theme.ts";

const ocean: Theme = {
  id: "6f0c3e0a-3a1e-4d55-9d7f-0d6d1a5f0c11",
  name: "Ocean",
  scheme: "dark",
  primaryColor: "#00aaff",
  accentColor: "#ffcc00",
  background: {
    kind: "image",
    imageId: "0b6fd4a2-6c1e-4c39-8a53-0f4f4bb3b0aa",
    fill: "contain",
    color: "#001122",
    overlay: { color: "#000000", opacityInPercent: 40 },
  },
  blurInPixels: 8,
  headerSurface: {},
  groupSurface: {},
  serviceSurface: {},
  serverSurface: {},
};

const appearance: Appearance = {
  identity: { language: null, name: "Varanda", logoId: null, faviconId: null },
  customCss: [],
  choice: {
    themeId: "afternoon-dark",
    changesWithTime: false,
    changes: [
      { startsAt: "06:30", themeId: "morning" },
      { startsAt: "12:00", themeId: ocean.id },
      { startsAt: "18:00", themeId: "night" },
    ],
  },
  themes: [ocean],
};

const at = (time: string) => new Date(`2030-01-01T${time}:00`);
const changing = { ...appearance, choice: { ...appearance.choice, changesWithTime: true } };

test("keeps the chosen Theme all day", () => {
  for (const time of ["03:00", "09:00", "15:00", "21:00"]) {
    expect(currentTheme(appearance, at(time)).id).toBe("afternoon-dark");
  }
});

test.each([
  ["00:00", "night"],
  ["06:29", "night"],
  ["06:30", "morning"],
  ["11:59", "morning"],
  ["12:00", ocean.id],
  ["18:00", "night"],
  ["23:59", "night"],
])("at %s uses %s when the Theme changes with the time", (time, expected) => {
  expect(currentTheme(changing, at(time)).id).toBe(expected);
});

test("finds the image of a Theme, and keeps how it is shown", () => {
  expect(currentTheme(changing, at("13:00")).look.background).toEqual({
    kind: "image",
    url: "/api/images/0b6fd4a2-6c1e-4c39-8a53-0f4f4bb3b0aa",
    fill: "contain",
    color: "#001122",
    overlay: { color: "#000000", opacityInPercent: 40 },
  });
});
