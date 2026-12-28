import type { ResolvedTheme } from "./current-theme.ts";
import { themeVariables } from "./variables.ts";

/** Dresses the whole document in a Theme. */
export function applyTheme({ id, look, palette }: ResolvedTheme) {
  const variables = themeVariables(look, palette);
  const declarations = Object.entries(variables).map(([name, value]) => `${name}: ${value};`);
  // In a layer, so that any CSS outside of one wins without needing !important.
  const css = `@layer theme { :root { color-scheme: ${look.scheme}; ${declarations.join(" ")} } }`;

  const style = document.getElementById("varanda-theme") ?? document.createElement("style");
  if (!style.isConnected) {
    style.id = "varanda-theme";
    document.head.append(style);
  }
  if (style.textContent !== css) style.textContent = css;

  document.documentElement.dataset.theme = id;
  document.documentElement.dataset.scheme = look.scheme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", variables["--varanda-background"]);
}
