import type { Page } from "@varanda/contract";
import { useEffect, useState } from "react";
import { changed, type History, redone, settled, startHistory, undone } from "./history.ts";
import { savesTheSame } from "./page-changes.ts";

/** Marks a field that is not part of the draft, so that the browser undoes what is typed there. */
export const ownUndo = { "data-own-undo": true };

const hasOwnUndo = (target: EventTarget | null) =>
  target instanceof Element && target.closest("[data-own-undo]") !== null;

type Direction = "undo" | "redo";
type Draft = {
  history: History<Page>;
  /** The last step taken back or forth. The count tells two equal steps apart. */
  step?: { direction: Direction; count: number };
};

function stepped(draft: Draft, direction: Direction): Draft {
  const { past, future } = draft.history;
  if ((direction === "undo" ? past : future).length === 0) return draft;
  return {
    history: (direction === "undo" ? undone : redone)(draft.history),
    step: { direction, count: (draft.step?.count ?? 0) + 1 },
  };
}

export type DraftPage = ReturnType<typeof useDraftPage>;

/** The Page being edited. Nothing reaches the server until it is saved. */
export function useDraftPage(saved: Page, firstChange?: Page) {
  // As it was at the start, so that the server can tell whether it changed elsewhere.
  const [before] = useState(saved);
  const [{ history, step }, setDraft] = useState<Draft>(() => {
    const start = startHistory(saved);
    return { history: firstChange ? changed(start, firstChange) : start };
  });
  const { past, present, future } = history;

  const update = (next: (history: History<Page>) => History<Page>) =>
    setDraft((draft) => ({ ...draft, history: next(draft.history) }));
  const undo = () => setDraft((draft) => stepped(draft, "undo"));
  const redo = () => setDraft((draft) => stepped(draft, "redo"));

  useEffect(() => {
    // Also inside a field of the draft: what is typed there is part of the same history.
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      const isRedo = key === "y" || (key === "z" && event.shiftKey);
      if (key !== "z" && !isRedo) return;
      if (hasOwnUndo(event.target)) return;
      event.preventDefault();
      setDraft((draft) => stepped(draft, isRedo ? "redo" : "undo"));
    };
    // The browser keeps one history for the whole document. Once a box with its own has nothing
    // left to undo, it goes on to a field of the draft, which would change the Page unasked.
    const onBeforeInput = (event: InputEvent) => {
      if (event.inputType.startsWith("history") && !hasOwnUndo(event.target))
        event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("beforeinput", onBeforeInput);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("beforeinput", onBeforeInput);
    };
  }, []);

  return {
    before,
    page: present,
    isChanged: present !== before && !savesTheSame(present, before),
    /** Changes with the same action in a row are undone together. */
    change: (change: (page: Page) => Page, action?: string) =>
      update((history) => changed(history, change(history.present), action)),
    settle: () => update(settled),
    undo: past.length > 0 ? undo : undefined,
    redo: future.length > 0 ? redo : undefined,
    step,
  };
}
