import { expect, type Page } from "@playwright/test";
import { password } from "./administrator.ts";
import { colorText } from "./colors.ts";
import { test } from "./test.ts";

const parts = (page: Page) =>
  page
    .locator("[data-part]")
    .evaluateAll((parts) => parts.map((part) => part.getAttribute("data-part")));

test("the Administrator arranges the Header and gives it a look", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("link", { name: "Plex" })).toBeVisible();
  expect(await parts(page)).toEqual(["brand", "search", "menu"]);
  const before = await (await page.request.get("/api/page")).json();

  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Edit page" }).click();
  await page.getByRole("button", { name: "Header", exact: true }).click();
  const panel = page.locator(".varanda-editor-panel");
  const preview = page.getByRole("region", { name: "The Header on the page" });

  await panel.getByRole("checkbox", { name: "Clock and date" }).check();
  await panel.getByRole("checkbox", { name: "Shortcuts" }).check();
  await expect(panel.getByRole("checkbox", { name: "Menu" })).toBeDisabled();
  await panel
    .getByRole("button", { name: "Move Clock and date", exact: true })
    .dragTo(panel.getByRole("button", { name: "Move Logo and name", exact: true }));
  // Past the weather, which is in the list although hidden, and past the search.
  await panel.getByRole("button", { name: "Move Menu", exact: true }).press("ArrowUp");
  await panel.getByRole("button", { name: "Move Menu", exact: true }).press("ArrowUp");
  await expect(panel.getByRole("button", { name: "Move Menu", exact: true })).toBeFocused();

  // The same without dragging. Each move is undone by itself, also when made with the keyboard.
  const names = panel.getByRole("listitem");
  const later = panel.getByRole("button", { name: "Move Menu later" });
  await expect(names.nth(3)).toContainText("Menu");
  await later.click();
  await expect(names.nth(4)).toContainText("Menu");
  await expect(later).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(names.nth(5)).toContainText("Menu");
  await expect(later).toBeDisabled();
  await expect(panel.getByRole("button", { name: "Move Menu earlier" })).toBeFocused();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(names.nth(4)).toContainText("Menu");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(names.nth(3)).toContainText("Menu");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(names.nth(4)).toContainText("Menu");
  await page.getByRole("button", { name: "Redo" }).click();

  await panel.getByText("Header background").click();
  await panel.getByLabel("Background behind the whole Header").check();
  await panel.getByRole("radio", { name: "Edge to edge" }).check();
  await panel.getByLabel("Stick to top while scrolling").uncheck();

  await preview.getByRole("button", { name: "Edit Shortcuts" }).click();
  await panel.getByLabel("Plex").check();
  await panel.getByRole("radio", { name: "Other" }).check();
  await colorText(panel, "Chosen color").fill("#102030");
  await page.getByRole("button", { name: "Save" }).click();

  const shortcut = page.getByRole("list", { name: "Shortcuts" }).getByRole("link");
  await expect(shortcut).toHaveAccessibleName(/^Plex: Online/);
  await page.reload();
  await expect(shortcut).toHaveAttribute("href", /Plex$/);
  expect(await parts(page)).toEqual(["clock", "brand", "shortcuts", "menu", "search"]);
  await expect(page.locator('[data-part="shortcuts"]')).toHaveCSS(
    "background-color",
    "color(srgb 0.0627451 0.12549 0.188235)",
  );
  const band = await page.locator(".varanda-header-background").boundingBox();
  const windowWidth = await page.evaluate(() => document.body.clientWidth);
  expect(band).toMatchObject({ x: 0, width: windowWidth });
  await expect(page.locator(".varanda-header")).toHaveCSS("position", "relative");

  // The other screens keep their own parts, always in sight.
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByLabel("Installation name")).toBeVisible();
  expect(await parts(page)).toEqual(["brand", "title", "menu"]);
  await expect(page.locator(".varanda-header")).toHaveCSS("position", "sticky");

  const after = await (await page.request.get("/api/page")).json();
  const restored = await page.request.put("/api/page", { data: { before: after, after: before } });
  expect(restored.ok()).toBe(true);
});

test("the keyboard skips the Header", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("link", { name: "Plex" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", { name: "Plex" })).toBeVisible();

  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toHaveCSS("width", "1px");
  await page.keyboard.press("Tab");
  await expect(skip).toBeFocused();
  await expect(skip).not.toHaveCSS("width", "1px");
  await page.keyboard.press("Enter");

  await expect(page.getByRole("main")).toBeFocused();

  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("navigation", { name: "Menu" })).toBeVisible();
});
