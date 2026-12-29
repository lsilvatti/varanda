import type { Identity } from "@varanda/contract";
import i18next from "i18next";
import { applyLanguage } from "../i18n.ts";
import { imageUrl } from "./current-theme.ts";

/**
 * The browser tab names the Settings screen too, so that the tab and screen readers identify it
 * (WCAG 2.2 SC 2.4.2). Every other screen shows only the name of the installation.
 */
function tabTitle(name: string, pathname: string) {
  const installation = name.trim() || "Varanda";
  return pathname === "/settings"
    ? `${i18next.t("settings.title")} — ${installation}`
    : installation;
}

/**
 * Shows the name and icon of the installation on the browser tab, and speaks its language. The tab
 * title follows the screen, so it is set again whenever the screen or the identity changes.
 */
export function applyIdentity({ language, name, logoId, faviconId }: Identity, pathname: string) {
  applyLanguage(language);
  document.title = tabTitle(name, pathname);
  const imageId = faviconId ?? logoId;
  document
    .querySelector('link[rel="icon"]')
    ?.setAttribute("href", imageId ? imageUrl(imageId) : "/icon.svg");
}
