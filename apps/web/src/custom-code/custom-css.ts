import type { CustomCode } from "@varanda/contract";
import { isSettingsAddress } from "../settings-address.ts";

/** Left out of the Settings, so that CSS that hides everything can always be undone there. */
export const acceptsCustomCss = (path: string) => !isSettingsAddress(path);

/**
 * Outside any layer, so that it wins over Varanda's own CSS. Each has its own element, so that a
 * mistake in one does not spoil the next.
 */
export function applyCustomCss(codes: CustomCode[]) {
  const applied = [...document.querySelectorAll("style[data-custom-css]")];
  const isApplied =
    applied.length === codes.length &&
    applied.every((style, index) => style.textContent === codes[index]?.content);
  // Applying the same again would load its fonts and images again.
  if (isApplied) return;

  for (const style of applied) style.remove();
  for (const { name, content } of codes) {
    const style = document.createElement("style");
    style.dataset.customCss = name;
    style.textContent = content;
    document.head.append(style);
  }
}
