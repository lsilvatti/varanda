import { motionTime } from "../motion.ts";
import { applyTheme, isShown } from "./apply-theme.ts";
import type { ResolvedTheme } from "./current-theme.ts";

/** Goes from the Theme in sight to another. The browser fades one picture of the page into the other. */
export function changeTheme(theme: ResolvedTheme) {
  const isSeen =
    !isShown(theme) &&
    document.visibilityState === "visible" &&
    motionTime("normal") > 0 &&
    // Not every browser has it.
    "startViewTransition" in document;
  if (!isSeen) return applyTheme(theme);
  // Another change, as of screen, can take its place. The Theme is applied all the same.
  document.startViewTransition(() => applyTheme(theme)).ready.catch(() => {});
}
