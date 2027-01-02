import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { builtInThemes } from "./built-in-themes.ts";
import { themeVariables } from "./variables.ts";

const root = join(import.meta.dirname, "../../../..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const names = (text: string, pattern: RegExp) => [...new Set(text.match(pattern))].sort();

const guide = read("docs/wiki/customization.md").replaceAll(/```[\s\S]*?```/g, "");

test("the guide lists exactly the variables that exist", () => {
  const { look, palette } = builtInThemes.morning;
  const fixed = names(read("apps/web/src/main.css"), /--varanda-[a-z-]+(?=:)/g);
  const existing = [...fixed, ...Object.keys(themeVariables(look, palette))].sort();
  expect(names(guide, /--varanda-[a-z-]+/g)).toEqual(existing);
});

test("the guide lists exactly the classes that exist", () => {
  const code = globSync("apps/web/src/**/*.tsx", { cwd: root }).map(read).join("\n");
  const className = /(?<![-\w])varanda-[a-z-]+/g;
  expect(names(guide, className)).toEqual(names(code, className));
});
