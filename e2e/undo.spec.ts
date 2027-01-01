import { expect } from "@playwright/test";
import { password } from "./administrator.ts";
import { colorText } from "./colors.ts";
import { openSection } from "./settings.ts";
import { test } from "./test.ts";

test("undoing in a search box leaves the Page alone", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Edit page" }).click();
  const panel = page.locator(".varanda-editor-panel");
  const announced = page.getByRole("status").filter({ hasText: /^Change (undone|redone)$/ });

  const catalog = page.getByRole("dialog");
  await page.getByRole("button", { name: "Add Block" }).click();
  await catalog.getByRole("button", { name: /Service Group/ }).click();
  await page.keyboard.type("Undone");
  await catalog.getByRole("button", { name: "Add Group" }).click();
  const group = page.getByRole("region", { name: "Undone" });
  await page.getByRole("button", { name: "Add Service to Undone" }).click();
  await catalog.getByRole("button", { name: /Plain Service/ }).click();
  await page.keyboard.type("Vault");
  await catalog.getByLabel("Link").fill("http://localhost:3100/api/health");
  await catalog.getByRole("button", { name: "Add Service" }).click();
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
  await panel.getByLabel("Name", { exact: true }).fill("Vaulted");
  await panel.getByLabel("Name", { exact: true }).press("Control+z");
  await expect(group.locator(".varanda-service-name")).toHaveText("Vault");
  await expect(announced).toHaveText("Change undone");
  await page.keyboard.press("Control+y");
  await expect(group.locator(".varanda-service-name")).toHaveText("Vaulted");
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
  const catalog = page.getByRole("dialog");
  await catalog.getByRole("button", { name: /Service Group/ }).click();
  await page.keyboard.type("Kept");
  await catalog.getByRole("button", { name: "Add Group" }).click();
  await page.getByRole("button", { name: "Header", exact: true }).click();
  await panel.getByRole("checkbox", { name: "Weather" }).click();

  const search = panel.getByRole("searchbox", { name: "City" });
  await search.pressSequentially("xy");
  for (let times = 0; times < 8; times++) await search.press("Control+z");
  await expect(search).toHaveValue("");
  await expect(page.getByRole("region", { name: "Kept" })).toBeVisible();
});

test("the Theme editor undoes a pull at a slider, a field and an image, but not half a color", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await openSection(page, "Theme");
  await page.getByRole("button", { name: "Create a Theme" }).click();
  const dialog = page.getByRole("dialog", { name: "Create a Theme" });
  const undo = dialog.getByRole("button", { name: "Undo" });
  const name = dialog.getByLabel("Theme name");
  await expect(undo).toBeDisabled();
  await name.pressSequentially("Sea");

  // Half typed, the text belongs to the browser, however often it is undone.
  const primary = colorText(dialog, "Primary color");
  const color = await primary.inputValue();
  await primary.press("End");
  await primary.press("Backspace");
  await primary.press("Backspace");
  await primary.press("Control+z");
  await expect(primary).toHaveValue(color);
  await expect(name).toHaveValue("Sea");
  // Whole again, it is part of the Theme.
  await primary.press("Control+z");
  await expect(name).toHaveValue("");
  await page.keyboard.press("Control+Shift+Z");
  await expect(name).toHaveValue("Sea");

  await dialog.getByRole("tab", { name: "Background" }).click();
  const blur = dialog.getByLabel(/^Background blur/);
  await blur.scrollIntoViewIfNeeded();
  const box = await blur.boundingBox();
  if (!box) throw new Error("Expected the slider in sight");
  const pull = async (from: number, to: number) => {
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width * from, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * to, y, { steps: 5 });
    await page.mouse.up();
    return blur.inputValue();
  };
  const first = await pull(0.1, 0.4);
  expect(await pull(0.4, 0.8)).not.toBe(first);
  await page.keyboard.press("Control+z");
  await expect(blur).toHaveValue(first);
  await page.keyboard.press("Control+z");
  await expect(blur).toHaveValue("0");

  await dialog.getByRole("radio", { name: "Image" }).check();
  const file = {
    name: "sea.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'),
  };
  await dialog.getByLabel("Image file").setInputFiles(file);
  await expect(dialog.getByText("sea.svg")).toBeVisible();
  await page.keyboard.press("Control+z");
  await expect(dialog.getByText("sea.svg")).toHaveCount(0);
  await page.keyboard.press("Control+y");
  await expect(dialog.getByText("sea.svg")).toBeVisible();

  // The buttons fit beside the title on the narrowest phones.
  await page.setViewportSize({ width: 320, height: 568 });
  await expect(undo).toBeInViewport({ ratio: 1 });
  await expect(dialog.getByRole("button", { name: "Redo" })).toBeInViewport({ ratio: 1 });

  while (await undo.isEnabled()) await undo.click();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
});
