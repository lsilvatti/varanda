import type { Identity } from "@varanda/contract";
import { imageUrl } from "./current-theme.ts";

/** Shows the name and icon of the installation on the browser tab. */
export function applyIdentity({ name, logoId, faviconId }: Identity) {
  document.title = name;
  const imageId = faviconId ?? logoId;
  document
    .querySelector('link[rel="icon"]')
    ?.setAttribute("href", imageId ? imageUrl(imageId) : "/icon.svg");
}
