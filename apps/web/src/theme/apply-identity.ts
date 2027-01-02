import type { CobogoPattern, Identity } from "@varanda/contract";
import i18next from "i18next";
import { applyLanguage } from "../i18n.ts";
import { isSettingsAddress } from "../settings-address.ts";
import { symbolUrl } from "./cobogo-block.ts";
import { imageUrl } from "./current-theme.ts";

/** Where the Administrator is. The editor shares its address with the Page, so it says so itself. */
type Place = { pathname: string; isEditing?: boolean };

/**
 * The browser tab names the Settings screen and the editor too, so that the tab and screen readers
 * identify them (WCAG 2.2 SC 2.4.2). Every other screen shows only the name of the installation.
 */
function tabTitle(name: string, { pathname, isEditing }: Place) {
  const installation = name.trim() || "Varanda";
  const screen =
    (isSettingsAddress(pathname) && "settings.title") || (isEditing && "page.editing") || undefined;
  return screen ? `${i18next.t(screen)} — ${installation}` : installation;
}

/**
 * Shows the name and icon of the installation on the browser tab, and speaks its language. The tab
 * title follows the screen, so it is set again whenever the screen or the identity changes. Without
 * an icon of its own, the tab shows the symbol of Varanda in the pattern of the wall.
 */
export function applyIdentity(
  { language, name, logoId, faviconId }: Identity,
  place: Place,
  pattern: CobogoPattern,
) {
  applyLanguage(language);
  document.title = tabTitle(name, place);
  const imageId = faviconId ?? logoId;
  document
    .querySelector('link[rel="icon"]')
    ?.setAttribute("href", imageId ? imageUrl(imageId) : symbolUrl(pattern));
}
