import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router";
import { addressOf, type Section, sectionAt, sections } from "../settings-address.ts";

/**
 * The address says which section is open. Moving to another one replaces it, so that the back
 * button of the browser leaves the Settings at once.
 */
export function useOpenSection(refused: Section | undefined) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const section = sectionAt(pathname);

  // To correct what was refused. An open window would vanish along with the section it is in, and
  // still keep the rest of the screen from being used, so this waits until it closes.
  useEffect(() => {
    if (!refused) return;
    const open = () => navigate(addressOf(refused), { replace: true });
    const dialog = document.querySelector("dialog[open]");
    if (!dialog) {
      open();
      return;
    }
    dialog.addEventListener("close", open, { once: true });
    return () => dialog.removeEventListener("close", open);
  }, [refused, navigate]);

  return {
    isKnown: section !== undefined,
    openSection: section ?? sections[0],
    /** The section is in sight as soon as this returns, so that something in it can get the focus. */
    show: (next: Section) => navigate(addressOf(next), { replace: true, flushSync: true }),
  };
}
