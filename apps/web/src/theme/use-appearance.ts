import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type Appearance, appearanceSchema, defaultIdentity } from "@varanda/contract";
import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { fetchAppearance } from "../api.ts";
import { acceptsCustomCss, applyCustomCss } from "../custom-code/custom-css.ts";
import { applyIdentity } from "./apply-identity.ts";
import { applyTheme } from "./apply-theme.ts";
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
  const { look, palette } = appearance
    ? currentTheme(appearance, now)
    : resolveTheme("morning", []);
  return { look, palette: palette ?? createPalette(look) };
}

function useMinute() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** Keeps the document in the current look, also when the time of day changes the Theme. */
export function useAppliedAppearance() {
  const { pathname } = useLocation();
  const { data: appearance } = useAppearance();
  const now = useMinute();

  useEffect(() => {
    if (!appearance) return;
    applyTheme(currentTheme(appearance, now));
    applyIdentity(appearance.identity);
    remember(appearance);
  }, [appearance, now]);

  const customCss = (appearance ?? remembered)?.customCss;
  useEffect(() => {
    applyCustomCss(customCss && acceptsCustomCss(pathname) ? customCss : []);
  }, [customCss, pathname]);
}

const storageKey = "varanda-appearance";

const remembered = recall();

/** Shows the last known look before the server answers, instead of flashing another one. */
export function applyRememberedAppearance() {
  applyTheme(remembered ? currentTheme(remembered, new Date()) : resolveTheme("morning", []));
  if (!remembered) return;
  applyIdentity(remembered.identity);
  if (acceptsCustomCss(window.location.pathname)) applyCustomCss(remembered.customCss);
}

function recall() {
  try {
    return appearanceSchema.parse(JSON.parse(localStorage.getItem(storageKey) ?? ""));
  } catch {
    // Nothing saved yet, saved by another version, or storage turned off.
    return undefined;
  }
}

function remember(appearance: Appearance) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(appearance));
  } catch {
    // Storage is full or turned off. The Theme still arrives with the server's answer.
  }
}
