import type { ResolvedTheme } from "./current-theme.ts";
import { themeVariables } from "./variables.ts";

const styleId = "varanda-theme";

function cssOf({ look, palette }: ResolvedTheme) {
  const variables = themeVariables(look, palette);
  const declarations = Object.entries(variables).map(([name, value]) => `${name}: ${value};`);
  // In a layer, so that any CSS outside of one wins without needing !important.
  return `@layer theme { :root { color-scheme: ${look.scheme}; ${declarations.join(" ")} } }`;
}

/** Whether the document already looks like this. */
export const isShown = (theme: ResolvedTheme) =>
  document.getElementById(styleId)?.textContent === cssOf(theme);

/** Dresses the whole document in a Theme. */
export function applyTheme(theme: ResolvedTheme) {
  const { id, look, palette } = theme;
  const css = cssOf(theme);

  const style = document.getElementById(styleId) ?? document.createElement("style");
  if (!style.isConnected) {
    style.id = styleId;
    document.head.append(style);
  }
  if (style.textContent !== css) style.textContent = css;

  document.documentElement.dataset.theme = id;
  document.documentElement.dataset.scheme = look.scheme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", themeVariables(look, palette)["--varanda-background"]);
}
