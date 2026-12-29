import { expect } from "@playwright/test";
import { password } from "./administrator.ts";
import { test } from "./test.ts";

test("undoing in a search box leaves the Page alone", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Edit page" }).click();
  const panel = page.locator(".varanda-editor-panel");
  const announced = page.getByRole("status").filter({ hasText: /^Change (undone|redone)$/ });

  await page.getByRole("button", { name: "Add Block" }).click();
  await page.getByRole("button", { name: "Group", exact: true }).click();
  await page.keyboard.type("Undone");
  const group = page.getByRole("region", { name: "Undone" });
  await page.getByRole("button", { name: "Add Service to Undone" }).click();
  await page.keyboard.type("Vault");
  await panel.getByText("Icon", { exact: true }).click();

  /** The browser undoes the text of the box, even when it has nothing left of its own to undo. */
  async function undoesOnlyTextOf(name: string) {
    const search = panel.getByRole("searchbox", { name });
    const before = await search.inputValue();
    await search.press("End");
    await search.pressSequentially("xy");
    await search.press("Control+z");
    await expect(search).not.toHaveValue(`${before}xy`);
    for (const shortcut of ["Control+y", "Control+Shift+Z"]) await search.press(shortcut);
    // More often than there is text to undo.
    for (let times = 0; times < 8; times++) await page.keyboard.press("Control+z");
    await expect(search).toBeFocused();
    await expect(group.locator(".varanda-service-name")).toHaveText("Vault");
    await expect(announced).toHaveCount(0);
  }
  await undoesOnlyTextOf("Search the collection");

  // Elsewhere the shortcuts undo the Page, and say so.
  await panel.getByLabel("Name", { exact: true }).press("Control+z");
  await expect(group.locator(".varanda-service-name")).not.toHaveText("Vault");
  await expect(announced).toHaveText("Change undone");
  await page.keyboard.press("Control+y");
  await expect(group.locator(".varanda-service-name")).toHaveText("Vault");
  await expect(announced).toHaveText("Change redone");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(announced).toHaveText("Change undone");
});

test("the City search has its own undo too", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Edit page" }).click();
  const panel = page.locator(".varanda-editor-panel");
  await page.getByRole("button", { name: "Add Block" }).click();
  await page.getByRole("button", { name: "Group", exact: true }).click();
  await page.keyboard.type("Kept");
  await page.getByRole("button", { name: "Header", exact: true }).click();
  await panel.getByRole("checkbox", { name: "Weather" }).click();

  const search = panel.getByRole("searchbox", { name: "City" });
  await search.pressSequentially("xy");
  for (let times = 0; times < 8; times++) await search.press("Control+z");
  await expect(search).toHaveValue("");
  await expect(page.getByRole("region", { name: "Kept" })).toBeVisible();
});
