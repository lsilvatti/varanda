import { expect, test } from "vitest";
import { acceptsCustomCss } from "./custom-css.ts";

test.each(["/settings", "/settings/", "/settings/code", "/settings/themes/new", "/Settings/code"])(
  "custom CSS stays off %s",
  (path) => {
    expect(acceptsCustomCss(path)).toBe(false);
  },
);

test.each(["/", "/login", "/settingsx"])("custom CSS applies to %s", (path) => {
  expect(acceptsCustomCss(path)).toBe(true);
});
