import { useCallback, useEffect, useEffectEvent, useSyncExternalStore } from "react";
import { useLocation, useNavigate } from "react-router";
import {
  addressOf,
  isSectionList,
  type Section,
  sectionAt,
  sections,
  settingsAddress,
} from "../settings-address.ts";

/** From here the menu stands beside the section. The styles divide the layouts at the same width. */
const wideScreen = "(width >= 64rem)";
const isWideNow = () => window.matchMedia(wideScreen).matches;

/**
 * The address says which section is open. On a wide screen, moving to another one replaces it, so
 * that the back button of the browser leaves the Settings at once. On a narrow one, the Settings by
 * themselves are the list of sections, and opening one adds to the history, to go back to the list.
 */
export function useOpenSection(refused: Section | undefined) {
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const section = sectionAt(pathname);
  const isList = isSectionList(pathname);

  function open(next: Section, { flushSync = false } = {}) {
    if (isList && !isWideNow()) {
      navigate(addressOf(next), { state: { cameFromList: true }, flushSync });
    } else {
      navigate(addressOf(next), { replace: true, state, flushSync });
    }
  }

  /** The section is in sight as soon as this returns, so that something in it can get the focus. */
  const show = (next: Section) => open(next, { flushSync: true });

  // The first section shows without an address of its own on a wide screen. It needs one before
  // the screen counts as narrow, or the list would take its place, and the focus with it.
  const keepSection = useEffectEvent(() => {
    if (isList && !isWideNow()) show(sections[0]);
  });
  const onLayoutChange = useCallback((notify: () => void) => {
    const query = window.matchMedia(wideScreen);
    const change = () => {
      keepSection();
      notify();
    };
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);
  const isWide = useSyncExternalStore(onLayoutChange, isWideNow);

  // To correct what was refused. An open window would vanish along with the section it is in, and
  // still keep the rest of the screen from being used, so this waits until it closes.
  const openRefused = useEffectEvent((refused: Section) => open(refused));
  useEffect(() => {
    if (!refused) return;
    const correct = () => openRefused(refused);
    const dialog = document.querySelector("dialog[open]");
    if (!dialog) {
      correct();
      return;
    }
    dialog.addEventListener("close", correct, { once: true });
    return () => dialog.removeEventListener("close", correct);
  }, [refused]);

  return {
    isKnown: isList || section !== undefined,
    isWide,
    /** None while a narrow screen shows the list. */
    openSection: section ?? (isWide ? sections[0] : undefined),
    show,
    /** Goes back when that is where the list is, so that the history does not fill with it. */
    showList: () =>
      state?.cameFromList ? navigate(-1) : navigate(settingsAddress, { replace: true }),
  };
}
