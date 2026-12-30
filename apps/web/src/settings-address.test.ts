import { expect, test } from "vitest";
import { addressOf, sectionAt, sections } from "./settings-address.ts";

test("every section has an address that leads back to it", () => {
  expect(sections.map(addressOf)).toEqual([
    "/settings/identity",
    "/settings/general",
    "/settings/access",
    "/settings/themes",
    "/settings/code",
    "/settings/export",
  ]);
  expect(sections.map((section) => sectionAt(addressOf(section)))).toEqual(sections);
  expect(sectionAt("/settings/code/")).toBe("customCode");
});

test("the Settings by themselves show the first section", () => {
  expect(sectionAt("/settings")).toBe("identity");
  expect(sectionAt("/settings/")).toBe("identity");
});

test.each(["/settings/unknown", "/settings/code/more", "/settings/customCode"])(
  "%s is no section",
  (path) => {
    expect(sectionAt(path)).toBeUndefined();
  },
);
