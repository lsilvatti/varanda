import { type PageWidth, pageWidthSchema } from "@varanda/contract";
import { useEffect } from "react";
import { recall, remember } from "../storage.ts";
import { usePage } from "./use-page.ts";

const storageKey = "varanda-page-width";

let saved: PageWidth = "normal";

/** Before the server answers, so that nothing changes width while a screen opens. */
export function applyRememberedPageWidth() {
  saved = recall(storageKey, pageWidthSchema) ?? "normal";
  show(saved);
}

/** Every screen has the width of the Page, so that nothing jumps from one to the next. */
export function useAppliedPageWidth(isAdministrator: boolean) {
  const width = usePage(isAdministrator).data?.width;
  useEffect(() => {
    if (!width) return;
    saved = width;
    show(width);
    remember(storageKey, width);
  }, [width]);
}

/** Shows a width that is not saved yet, for as long as the editor is open. */
export function usePageWidthPreview(width: PageWidth) {
  useEffect(() => {
    show(width);
    return () => show(saved);
  }, [width]);
}

function show(width: PageWidth) {
  document.documentElement.dataset.width = width;
}
