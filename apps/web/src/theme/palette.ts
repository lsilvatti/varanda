import type { ThemeRequest } from "@varanda/contract";
import { mix, readable, textOn } from "./color.ts";

/** What a Theme looks like, apart from its name and from where its image is stored. */
export type Look = Omit<ThemeRequest, "name" | "background"> & {
  background: { kind: "cobogo" | "color"; color: string } | { kind: "image"; url: string };
};

/** Three tones of the same color, so that the openings of the wall are not all alike. */
export type Tones = [string, string, string];

export type Palette = {
  background: string;
  primary: string;
  onPrimary: string;
  accent: string;
  onAccent: string;
  panel: string;
  field: string;
  ink: string;
  muted: string;
  line: string;
  control: string;
  error: string;
  /** From the top of the cobogó wall to the bottom. */
  openings: [Tones, Tones, Tones];
};

/** Calculates every color from the few that were chosen, keeping text readable. */
export function createPalette(look: Look): Palette {
  const { primaryColor: primary, accentColor: accent } = look;
  const isLight = look.scheme === "light";
  const panel = isLight ? mix("#ffffff", primary, 0.03) : mix("#0c1114", primary, 0.07);
  const field = isLight ? "#ffffff" : mix(panel, "#000000", 0.35);
  // Fields and panels are almost alike. Text is measured on the one that is harder to read on.
  const hardest = isLight ? panel : mix(panel, "#ffffff", 0.02);
  const ink = readable(
    isLight ? mix("#10181b", primary, 0.15) : mix("#f4f6f7", primary, 0.05),
    hardest,
    10,
  );
  const background = look.background.kind === "image" ? panel : look.background.color;

  return {
    background,
    primary,
    onPrimary: textOn(primary),
    accent,
    onAccent: textOn(accent),
    panel,
    field,
    ink,
    muted: readable(mix(ink, panel, 0.3), hardest, 5),
    line: mix(panel, ink, 0.16),
    control: readable(mix(panel, ink, 0.5), hardest, 3.2),
    error: readable("#b93a26", hardest, 5),
    openings: [
      // By day the openings let light in. By night they stay close to the wall.
      tonesOf(isLight ? accent : mix(accent, background, 0.65)),
      tonesOf(isLight ? mix(primary, "#ffffff", 0.5) : mix(primary, background, 0.65)),
      tonesOf(mix(background, textOn(background), 0.1)),
    ],
  };
}

const tonesOf = (color: string): Tones => [
  color,
  mix(color, "#000000", 0.08),
  mix(color, "#ffffff", 0.16),
];
