import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type Appearance, appearanceSchema } from "@varanda/contract";
import { useEffect, useState } from "react";
import { fetchAppearance } from "../api.ts";
import { applyTheme } from "./apply-theme.ts";
import { currentTheme, resolveTheme } from "./current-theme.ts";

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

/** Keeps the document in the current Theme, also when the time of day changes it. */
export function useCurrentTheme() {
  const { data: appearance } = useAppearance();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!appearance) return;
    applyTheme(currentTheme(appearance, now));
    remember(appearance);
  }, [appearance, now]);
}

const storageKey = "varanda-appearance";

/** Shows the last known Theme before the server answers, instead of flashing another one. */
export function applyRememberedTheme() {
  const appearance = recall();
  applyTheme(appearance ? currentTheme(appearance, new Date()) : resolveTheme("morning", []));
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
