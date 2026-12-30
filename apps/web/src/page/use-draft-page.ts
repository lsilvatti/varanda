import type { Page } from "@varanda/contract";
import { useState } from "react";
import { changed, startHistory } from "../history.ts";
import { useHistory } from "../use-history.ts";
import { savesTheSame } from "./page-changes.ts";

export type DraftPage = ReturnType<typeof useDraftPage>;

/** The Page being edited. Nothing reaches the server until it is saved. */
export function useDraftPage(saved: Page, firstChange?: Page) {
  // As it was at the start, so that the server can tell whether it changed elsewhere.
  const [before] = useState(saved);
  const { present: page, ...history } = useHistory(() => {
    const start = startHistory(saved);
    return firstChange ? changed(start, firstChange) : start;
  });
  return {
    ...history,
    before,
    page,
    isChanged: page !== before && !savesTheSame(page, before),
  };
}
