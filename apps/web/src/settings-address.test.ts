import { expect, test } from "vitest";
import { addressOf, isSectionList, sectionAt, sections } from "./settings-address.ts";

test("every section has an address that leads back to it", () => {
  expect(sections.map(addressOf)).toEqual([
    "/settings/general",
    "/settings/page",
    "/settings/themes",
    "/settings/integrations",
    "/settings/access",
    "/settings/code",
    "/settings/export",
  ]);
  expect(sections.map((section) => sectionAt(addressOf(section)))).toEqual(sections);
  expect(sectionAt("/settings/code/")).toBe("customCode");
});

test("the Settings by themselves are the list of sections", () => {
  expect(isSectionList("/settings")).toBe(true);
  expect(isSectionList("/settings/")).toBe(true);
  expect(isSectionList("/settings/code")).toBe(false);
});

test.each(["/settings", "/settings/unknown", "/settings/code/more", "/settings/customCode"])(
  "%s is no section",
  (path) => {
    expect(sectionAt(path)).toBeUndefined();
  },
);
