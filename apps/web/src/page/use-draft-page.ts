import type { Page } from "@varanda/contract";
import { useEffect, useState } from "react";
import { changed, redone, settled, startHistory, undone } from "./history.ts";

export type DraftPage = ReturnType<typeof useDraftPage>;

/** The Page being edited. Nothing reaches the server until it is saved. */
export function useDraftPage(saved: Page, firstChange?: Page) {
  // As it was at the start, so that the server can tell whether it changed elsewhere.
  const [before] = useState(saved);
  const [history, setHistory] = useState(() => {
    const start = startHistory(saved);
    return firstChange ? changed(start, firstChange) : start;
  });
  const { past, present, future } = history;

  const undo = () => setHistory(undone);
  const redo = () => setHistory(redone);

  useEffect(() => {
    // Also inside a field: what is typed there is part of the same history.
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      const isRedo = key === "y" || (key === "z" && event.shiftKey);
      if (key !== "z" && !isRedo) return;
      event.preventDefault();
      setHistory(isRedo ? redone : undone);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return {
    before,
    page: present,
    isChanged: past.length > 0 && JSON.stringify(present) !== JSON.stringify(before),
    /** Changes with the same action in a row are undone together. */
    change: (change: (page: Page) => Page, action?: string) =>
      setHistory((history) => changed(history, change(history.present), action)),
    settle: () => setHistory(settled),
    undo: past.length > 0 ? undo : undefined,
    redo: future.length > 0 ? redo : undefined,
  };
}
