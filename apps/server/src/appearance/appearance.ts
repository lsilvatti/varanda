import { randomUUID } from "node:crypto";
import {
  builtInThemeIds,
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

export const chooseTheme =
  (choice: ThemeChoice): AppearanceChange =>
  ({ themes }) => {
    const known = new Set<ThemeId>([...builtInThemeIds, ...themes.map(({ id }) => id)]);
    if (themeIdsIn(choice).some((id) => !known.has(id))) throw new RefusedError("not-found");
    const changes = choice.changes.toSorted((a, b) => a.startsAt.localeCompare(b.startsAt));
    return { choice: { ...choice, changes }, themes };
  };

export const addTheme =
  (values: ThemeRequest): AppearanceChange =>
  ({ choice, themes }) => ({ choice, themes: [...themes, { id: randomUUID(), ...values }] });

export const updateTheme =
  (id: string, values: ThemeRequest): AppearanceChange =>
  ({ choice, themes }) => {
    ensureExists(themes, id);
    return {
      choice,
      themes: themes.map((theme) => (theme.id === id ? { id, ...values } : theme)),
    };
  };

/** Refuses a Theme in use, also at another time of day, so the look never changes by surprise. */
export const deleteTheme =
  (id: string): AppearanceChange =>
  ({ choice, themes }) => {
    ensureExists(themes, id);
    if (themeIdsIn(choice).includes(id)) throw new RefusedError("theme-in-use");
    return { choice, themes: themes.filter((theme) => theme.id !== id) };
  };

const themeIdsIn = (choice: ThemeChoice): ThemeId[] => [
  choice.themeId,
  ...choice.changes.map(({ themeId }) => themeId),
];

function ensureExists(themes: Theme[], id: string) {
  if (!themes.some((theme) => theme.id === id)) throw new RefusedError("not-found");
}
