import { type BuiltInThemeId, builtInThemeIds } from "@varanda/contract";
import type { Look, Palette } from "./palette.ts";

/** Their colors were chosen by eye, one by one, instead of being calculated. */
export const builtInThemes: Record<BuiltInThemeId, { look: Look; palette: Palette }> = {
  morning: {
    look: {
      scheme: "light",
      primaryColor: "#0f6f67",
      accentColor: "#a5d5ee",
      background: { kind: "cobogo", color: "#efdfbf" },
      blurInPixels: 0,
      headerSurface: {},
      groupSurface: {},
      serviceSurface: {},
      serverSurface: {},
    },
    palette: {
      background: "#efdfbf",
      primary: "#0f6f67",
      onPrimary: "#ffffff",
      accent: "#a5d5ee",
      onAccent: "#12343b",
      panel: "#fffdf8",
      field: "#ffffff",
      ink: "#12343b",
      muted: "#47636a",
      line: "#d8cbae",
      control: "#74898c",
      error: "#a83220",
      openings: [
        ["#a5d5ee", "#97cbe8", "#b5def2"],
        ["#7cc4bb", "#6cb9b0", "#8ccdc4"],
        ["#dfc698", "#d8bd8b", "#e5cfa5"],
      ],
    },
  },
  "afternoon-light": {
    look: {
      scheme: "light",
      primaryColor: "#7b3b6b",
      accentColor: "#f8c88a",
      background: { kind: "cobogo", color: "#f5ddb9" },
      blurInPixels: 0,
      headerSurface: {},
      groupSurface: {},
      serviceSurface: {},
      serverSurface: {},
    },
    palette: {
      background: "#f5ddb9",
      primary: "#7b3b6b",
      onPrimary: "#ffffff",
      accent: "#f8c88a",
      onAccent: "#3b1f3a",
      panel: "#fffaf3",
      field: "#ffffff",
      ink: "#3b1f3a",
      muted: "#6d5268",
      line: "#e6cda9",
      control: "#98809a",
      error: "#a02a1a",
      openings: [
        ["#f5b27c", "#f0a36c", "#f8c293"],
        ["#c9a6c4", "#bd98ba", "#d4b5cf"],
        ["#e2bd8c", "#dab27f", "#e9c89b"],
      ],
    },
  },
  "afternoon-dark": {
    look: {
      scheme: "dark",
      primaryColor: "#f6b871",
      accentColor: "#f0a88c",
      background: { kind: "cobogo", color: "#3b2742" },
      blurInPixels: 0,
      headerSurface: {},
      groupSurface: {},
      serviceSurface: {},
      serverSurface: {},
    },
    palette: {
      background: "#3b2742",
      primary: "#f6b871",
      onPrimary: "#2c1826",
      accent: "#f0a88c",
      onAccent: "#2c1826",
      panel: "#21152a",
      field: "#190f21",
      ink: "#fbf1ea",
      muted: "#d3c0cf",
      line: "#49334f",
      control: "#9c86a0",
      error: "#ffb4a2",
      openings: [
        ["#9a5647", "#8a4b45", "#a9624d"],
        ["#614878", "#563f6c", "#6c5284"],
        ["#543b46", "#4a333f", "#5f4550"],
      ],
    },
  },
  night: {
    look: {
      scheme: "dark",
      primaryColor: "#a9c2f6",
      accentColor: "#efdda2",
      background: { kind: "cobogo", color: "#111c33" },
      blurInPixels: 0,
      headerSurface: {},
      groupSurface: {},
      serviceSurface: {},
      serverSurface: {},
    },
    palette: {
      background: "#111c33",
      primary: "#a9c2f6",
      onPrimary: "#0b1428",
      accent: "#efdda2",
      onAccent: "#0b1428",
      panel: "#0a1223",
      field: "#060c18",
      ink: "#eef2fb",
      muted: "#b3bfd8",
      line: "#24304d",
      control: "#7685a6",
      error: "#ffb4a2",
      openings: [
        ["#253b6c", "#20345f", "#2b4379"],
        ["#1d4459", "#193b4e", "#234e65"],
        ["#272e42", "#222839", "#2d354b"],
      ],
    },
  },
};

/** The built-in Theme of the other color mode, for the same time of day. */
const counterparts: Record<BuiltInThemeId, BuiltInThemeId> = {
  morning: "night",
  "afternoon-light": "afternoon-dark",
  "afternoon-dark": "afternoon-light",
  night: "morning",
};

/**
 * A wall taken from a built-in Theme of the other color mode becomes the one of the chosen mode.
 * It keeps its pattern, which goes with either mode. Any other background is returned as it is.
 */
export function wallFor(background: Look["background"], scheme: Look["scheme"]) {
  if (background.kind !== "cobogo") return background;
  const { pattern, ...wall } = background;
  const written = JSON.stringify(wall);
  const id = builtInThemeIds.find(
    (id) => JSON.stringify(builtInThemes[id].look.background) === written,
  );
  if (!id || builtInThemes[id].look.scheme === scheme) return background;
  return { ...builtInThemes[counterparts[id]].look.background, ...(pattern && { pattern }) };
}
