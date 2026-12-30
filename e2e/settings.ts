import type { Page } from "@playwright/test";

/** Opens a section of the Settings, which show one at a time. */
export async function openSection(page: Page, name: string) {
  const menu = page.getByRole("navigation", { name: "Sections" });
  const back = page.getByRole("link", { name: "Back to the sections" });
  // On a narrow screen, an open section stands in place of the menu.
  await menu.or(back).waitFor();
  if (await back.isVisible()) await back.click();
  await menu.getByRole("link", { name: new RegExp(`^${name}`) }).click();
}
