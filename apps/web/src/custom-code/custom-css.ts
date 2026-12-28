/** Left out of the Settings, so that CSS that hides everything can always be undone there. */
export const acceptsCustomCss = (path: string) => path !== "/settings";

/** Outside any layer, so that it wins over Varanda's own CSS. */
export function applyCustomCss(css: string) {
  const style = document.getElementById("varanda-custom-css") ?? document.createElement("style");
  if (!style.isConnected) {
    style.id = "varanda-custom-css";
    document.head.append(style);
  }
  if (style.textContent !== css) style.textContent = css;
}
