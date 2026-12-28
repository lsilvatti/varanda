import type { Identity } from "@varanda/contract";
import { applyLanguage } from "../i18n.ts";
import { imageUrl } from "./current-theme.ts";

/** Shows the name and icon of the installation on the browser tab, and speaks its language. */
export function applyIdentity({ language, name, logoId, faviconId }: Identity) {
  applyLanguage(language);
  document.title = name;
  const imageId = faviconId ?? logoId;
  document
    .querySelector('link[rel="icon"]')
    ?.setAttribute("href", imageId ? imageUrl(imageId) : "/icon.svg");
}
