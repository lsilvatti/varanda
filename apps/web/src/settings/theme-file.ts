import { maximumThemeFileBytes, parseThemeFile, type Theme } from "@varanda/contract";
import { ApiError, fetchThemeFile, importThemeFile } from "../api.ts";
import { readJson, saveFile } from "./json-file.ts";

/** Saves one Theme, with its image, on the device of the Administrator. */
export async function downloadTheme({ id, name }: Theme) {
  saveFile(await fetchThemeFile(id), themeFileName(name));
}

/** Without the characters that some systems do not allow in the name of a file. */
export function themeFileName(name: string) {
  const words = name.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  return `${["varanda-theme", ...words].join("-")}.json`;
}

/** Finds mistakes before anything is sent. The server checks it again. */
export async function importTheme(file: File) {
  if (file.size > maximumThemeFileBytes) throw new ApiError("theme-file-too-large");
  const parsed = parseThemeFile(await readJson(file));
  if ("refusal" in parsed) throw new ApiError(parsed.refusal);
  return importThemeFile(parsed.content);
}
