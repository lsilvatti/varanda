import {
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useState,
} from "react";
import { flushSync } from "react-dom";
import type { Offset } from "./moved.ts";

const steps: Record<string, Offset> = {
  ArrowLeft: -1,
  ArrowUp: -1,
  ArrowRight: 1,
  ArrowDown: 1,
};

/**
 * Moves with one of two buttons side by side, for earlier and later, and keeps the focus on it. At
 * either end that button is disabled, and the other one takes the focus.
 */
export function moveWithButton(button: HTMLButtonElement, offset: Offset, move: () => void) {
  flushSync(move);
  const other = offset === -1 ? button.nextElementSibling : button.previousElementSibling;
  if (!button.disabled) button.focus();
  else if (other instanceof HTMLElement) other.focus();
}

/**
 * Changes the order of a short list while dragging, which suits items of the same size. Each item
 * needs `data-place` with its index, and a handle with what `handleOf` gives. Moving with the keys can
 * do more than dragging, such as announcing the new place, or being undone one move at a time.
 */
export function useReorder<Key>(
  move: (key: Key, to: number) => void,
  moveWithKeys: (key: Key, to: number) => void = move,
) {
  const [draggedKey, setDraggedKey] = useState<Key>();

  useEffect(() => {
    if (draggedKey === undefined) return;
    // On the window, because the item under the pointer changes place in the document.
    const onMove = ({ clientX, clientY }: PointerEvent) => {
      const item = document.elementFromPoint(clientX, clientY)?.closest("[data-place]");
      if (item) move(draggedKey, Number(item.getAttribute("data-place")));
    };
    const onEnd = () => setDraggedKey(undefined);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
    };
  });

  return {
    draggedKey,
    handleOf: (key: Key, index: number) => ({
      onPointerDown: ({ button }: ReactPointerEvent) => {
        if (button === 0) setDraggedKey(key);
      },
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        const step = steps[event.key];
        if (!step) return;
        event.preventDefault();
        const handle = event.currentTarget;
        flushSync(() => moveWithKeys(key, index + step));
        // Moving it in the document may have taken the focus away.
        handle.focus();
      },
    }),
  };
}
