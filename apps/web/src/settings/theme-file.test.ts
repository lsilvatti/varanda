import { expect, test } from "vitest";
import { themeFileName } from "./theme-file.ts";

test("names the file after the Theme, with only letters, numbers and hyphens", () => {
  expect(themeFileName("Noite / São João 2")).toBe("varanda-theme-noite-são-joão-2.json");
  expect(themeFileName("★")).toBe("varanda-theme.json");
});
