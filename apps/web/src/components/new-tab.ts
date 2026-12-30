import type { MouseEvent } from "react";

/** A click on a link meant for another tab or window, which is up to the browser. */
export const isForNewTab = ({ metaKey, ctrlKey, shiftKey, altKey }: MouseEvent) =>
  metaKey || ctrlKey || shiftKey || altKey;
