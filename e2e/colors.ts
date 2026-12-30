import type { Locator, Page } from "@playwright/test";

/** The written one of the two controls of a color, which share a name. */
export const colorText = (scope: Page | Locator, name: string) =>
  scope.getByLabel(name, { exact: true }).and(scope.locator('[type="text"]'));
