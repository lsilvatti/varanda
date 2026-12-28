import { type PageWidth, pageWidthSchema } from "@varanda/contract";
import { useEffect } from "react";
import { usePage } from "./use-page.ts";

const storageKey = "varanda-page-width";

let saved: PageWidth = "normal";

/** Before the server answers, so that nothing changes width while a screen opens. */
export function applyRememberedPageWidth() {
  try {
    saved = pageWidthSchema.catch("normal").parse(localStorage.getItem(storageKey));
  } catch {
    // Storage is turned off.
  }
  show(saved);
}

/** Every screen has the width of the Page, so that nothing jumps from one to the next. */
export function useAppliedPageWidth(isAdministrator: boolean) {
  const width = usePage(isAdministrator).data?.width;
  useEffect(() => {
    if (!width) return;
    saved = width;
    show(width);
    try {
      localStorage.setItem(storageKey, width);
    } catch {
      // Storage is full or turned off. The width still arrives with the server's answer.
    }
  }, [width]);
}

function show(width: PageWidth) {
  document.documentElement.dataset.width = width;
}
