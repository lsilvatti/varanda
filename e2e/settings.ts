import type { Page } from "@playwright/test";

/** Opens a section of the Settings, which show one at a time. */
export const openSection = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Sections" })
    .getByRole("link", { name: new RegExp(`^${name}`) })
    .click();
