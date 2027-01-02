import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type Appearance, appearanceSchema, defaultIdentity } from "@varanda/contract";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { fetchAppearance } from "../api.ts";
import { acceptsCustomCss, applyCustomCss } from "../custom-code/custom-css.ts";
import { useIsUnlocked } from "../editing.ts";
import { recall, remember } from "../storage.ts";
import { applyIdentity } from "./apply-identity.ts";
import { applyTheme } from "./apply-theme.ts";
import { builtInThemes } from "./built-in-themes.ts";
import { changeTheme } from "./change-theme.ts";
import { symbolPatternOf } from "./cobogo-block.ts";
import { currentTheme, resolveTheme } from "./current-theme.ts";
import { createPalette } from "./palette.ts";

const queryKey = ["appearance"];

export const useAppearance = () => useQuery({ queryKey, queryFn: fetchAppearance });

/** For any request that answers with the updated Appearance. */
export function useAppearanceChange<Values>(request: (values: Values) => Promise<Appearance>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    // One at a time, so that the last choice is also the last one saved.
    scope: { id: "appearance" },
    onSuccess: (appearance) => queryClient.setQueryData(queryKey, appearance),
  });
}

/** The name, logo, favicon and language, from the last visit until the server answers. */
export const useIdentity = () =>
  useAppearance().data?.identity ?? remembered?.identity ?? defaultIdentity;

/** The Theme shown right now, with its colors, for what has to be calculated from them. */
export function useCurrentTheme() {
  const appearance = useAppearance().data ?? remembered;
  const now = useMinute();
  const { id, look, palette } = appearance
    ? currentTheme(appearance, now)
    : resolveTheme("morning", []);
  return { look, palette: palette ?? createPalette(look), isBuiltIn: id in builtInThemes };
}

/** The current time, renewed as each minute begins. */
export function useMinute() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const untilNext = 60_000 - (now.getTime() % 60_000);
    const timer = setTimeout(() => setNow(new Date()), untilNext);
    return () => clearTimeout(timer);
  }, [now]);
  return now;
}

/** Keeps the document in the current look, also when the time of day changes the Theme. */
export function useAppliedAppearance() {
  const { pathname, state } = useLocation();
  // As the Page screen decides it.
  const isUnlocked = useIsUnlocked();
  const isEditing = pathname === "/" && Boolean(state?.isEditing) && isUnlocked;
  const { data: appearance } = useAppearance();
  const now = useMinute();
  const isOpen = useRef(false);

  useEffect(() => {
    if (!appearance) return;
    const theme = currentTheme(appearance, now);
    // The first answer may correct what was remembered, which is no change to look at.
    if (isOpen.current) changeTheme(theme);
    else applyTheme(theme);
    isOpen.current = true;
    applyIdentity(appearance.identity, { pathname, isEditing }, symbolPatternOf(theme.look));
    remember(storageKey, appearance);
  }, [appearance, now, pathname, isEditing]);

  const customCss = (appearance ?? remembered)?.customCss;
  useEffect(() => {
    applyCustomCss(customCss && acceptsCustomCss(pathname) ? customCss : []);
  }, [customCss, pathname]);
}

const storageKey = "varanda-appearance";

const remembered = recall(storageKey, appearanceSchema);

/** Shows the last known look before the server answers, instead of flashing another one. */
export function applyRememberedAppearance() {
  const theme = remembered ? currentTheme(remembered, new Date()) : resolveTheme("morning", []);
  applyTheme(theme);
  if (!remembered) return;
  applyIdentity(
    remembered.identity,
    { pathname: window.location.pathname },
    symbolPatternOf(theme.look),
  );
  if (acceptsCustomCss(window.location.pathname)) applyCustomCss(remembered.customCss);
}
