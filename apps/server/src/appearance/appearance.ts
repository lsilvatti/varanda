import { randomUUID } from "node:crypto";
import {
  builtInThemeIds,
  type CustomCode,
  type Identity,
  type Theme,
  type ThemeChoice,
  type ThemeId,
  type ThemeRequest,
} from "@varanda/contract";
import { RefusedError } from "../errors.ts";
import type { AppearanceChange } from "./ports.ts";

export const defaultChoice: ThemeChoice = {
  themeId: "morning",
  changesWithTime: false,
  changes: [
    { startsAt: "06:00", themeId: "morning" },
    { startsAt: "12:00", themeId: "afternoon-light" },
    { startsAt: "18:00", themeId: "night" },
  ],
};

export const changeIdentity =
  (identity: Identity): AppearanceChange =>
  (appearance) => ({ ...appearance, identity });

export const changeCustomCss =
  (customCss: CustomCode[]): AppearanceChange =>
  (appearance) => ({ ...appearance, customCss });

export const chooseTheme =
  (choice: ThemeChoice): AppearanceChange =>
  (appearance) => {
    const ownThemeIds = appearance.themes.map(({ id }) => id);
    const known = new Set<ThemeId>([...builtInThemeIds, ...ownThemeIds]);
    if (themeIdsIn(choice).some((id) => !known.has(id))) throw new RefusedError("not-found");
    const changes = choice.changes.toSorted((a, b) => a.startsAt.localeCompare(b.startsAt));
    return { ...appearance, choice: { ...choice, changes } };
  };

export const addTheme =
  (values: ThemeRequest): AppearanceChange =>
  (appearance) => ({
    ...appearance,
    themes: [...appearance.themes, { id: randomUUID(), ...values }],
  });

export const updateTheme =
  (id: string, values: ThemeRequest): AppearanceChange =>
  (appearance) => {
    ensureExists(appearance.themes, id);
    const themes = appearance.themes.map((theme) => (theme.id === id ? { id, ...values } : theme));
    return { ...appearance, themes };
  };

/** Refuses a Theme in use, also at another time of day, so the look never changes by surprise. */
export const deleteTheme =
  (id: string): AppearanceChange =>
  (appearance) => {
    ensureExists(appearance.themes, id);
    if (themeIdsIn(appearance.choice).includes(id)) throw new RefusedError("theme-in-use");
    return { ...appearance, themes: appearance.themes.filter((theme) => theme.id !== id) };
  };

const themeIdsIn = (choice: ThemeChoice): ThemeId[] => [
  choice.themeId,
  ...choice.changes.map(({ themeId }) => themeId),
];

function ensureExists(themes: Theme[], id: string) {
  if (!themes.some((theme) => theme.id === id)) throw new RefusedError("not-found");
}
