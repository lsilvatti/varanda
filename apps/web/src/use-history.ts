import { type FocusEvent, useEffect, useEffectEvent, useState } from "react";
import { hasOwnUndo } from "./components/index.ts";
import { changed, type History, redone, settled, undone } from "./history.ts";

type Direction = "undo" | "redo";
/** The last step taken back or forth. The count tells two equal steps apart. */
export type Step = { direction: Direction; count: number };
type State<Value> = { history: History<Value>; step?: Step };

function stepped<Value>(state: State<Value>, direction: Direction): State<Value> {
  const { past, future } = state.history;
  if ((direction === "undo" ? past : future).length === 0) return state;
  return {
    history: (direction === "undo" ? undone : redone)(state.history),
    step: { direction, count: (state.step?.count ?? 0) + 1 },
  };
}

/** For the form around the fields: leaving a field or ending a press ends its step. */
export const settlingWith = (settle: () => void) => ({
  onBlur: ({ relatedTarget }: FocusEvent) => {
    // A pressed slider changes before the focus gets to it, so this would cut its first pull in two.
    if (relatedTarget instanceof HTMLInputElement && relatedTarget.type === "range") return;
    settle();
  },
  onPointerUp: settle,
});

/**
 * A draft whose changes can be undone and redone, also with the keyboard, for as long as it is on
 * screen. A draft in a dialog gives that dialog, so that keys pressed in another one leave it alone.
 */
export function useHistory<Value>(
  begin: () => History<Value>,
  dialogOf?: () => Element | null | undefined,
) {
  const [{ history, step }, setState] = useState<State<Value>>(() => ({ history: begin() }));
  const { past, present, future } = history;

  const update = (next: (history: History<Value>) => History<Value>) =>
    setState((state) => ({ ...state, history: next(state.history) }));
  const undo = () => setState((state) => stepped(state, "undo"));
  const redo = () => setState((state) => stepped(state, "redo"));

  /** The body has the focus when what had it is gone. */
  const isElsewhere = useEffectEvent(
    (target: EventTarget | null) =>
      dialogOf !== undefined &&
      target instanceof Element &&
      target !== document.body &&
      !dialogOf()?.contains(target),
  );

  useEffect(() => {
    // Also inside a field of the draft: what is typed there is part of the same history.
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      const isRedo = key === "y" || (key === "z" && event.shiftKey);
      if (key !== "z" && !isRedo) return;
      if (hasOwnUndo(event.target) || isElsewhere(event.target)) return;
      event.preventDefault();
      setState((state) => stepped(state, isRedo ? "redo" : "undo"));
    };
    // The browser keeps one history for the whole document. Once a box with its own has nothing
    // left to undo, it goes on to a field of the draft, which would change the draft unasked.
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
    present,
    /** Changes with the same action in a row are undone together. */
    change: (change: (present: Value) => Value, action?: string) =>
      update((history) => changed(history, change(history.present), action)),
    settle: () => update(settled),
    undo: past.length > 0 ? undo : undefined,
    redo: future.length > 0 ? redo : undefined,
    step,
  };
}
