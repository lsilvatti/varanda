import { expect, type Page } from "@playwright/test";
import { password } from "./administrator.ts";
import { test } from "./test.ts";

/** In the editor, with a new Group whose panel is closed. Nothing is saved. */
async function editNewGroup(page: Page, name: string) {
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Edit page" }).click();
  await page.getByRole("button", { name: "Add Block" }).click();
  const catalog = page.getByRole("dialog");
  await catalog.getByRole("button", { name: /Service Group/ }).click();
  await page.keyboard.type(name);
  await catalog.getByRole("button", { name: "Add Group" }).click();
  await page.keyboard.press("Escape");
}

test("the panel moves aside, closes by a click on empty space and not by a drag", async ({
  page,
}) => {
  await editNewGroup(page, "Covered");
  const panel = page.locator(".varanda-editor-panel");
  const edit = page.getByRole("button", { name: "Edit Covered" });
  const tips = page.locator(".varanda-editor-tips");
  await edit.click();

  const side = await panel.getAttribute("data-side");
  const other = side === "right" ? "left" : "right";
  const before = await panel.boundingBox();
  await panel.getByRole("button", { name: `Move panel to the ${other}` }).click();
  await expect(panel).toHaveAttribute("data-side", other);
  expect((await panel.boundingBox())?.x).not.toBe(before?.x);

  // Selecting text and pulling a width may both end on empty space.
  const margin = { x: 5, y: (page.viewportSize()?.height ?? 0) - 5 };
  for (const from of [
    panel.getByLabel("Group name"),
    page.getByRole("slider", { name: "Width of Covered" }),
  ]) {
    await from.hover();
    await page.mouse.down();
    await page.mouse.move(margin.x, margin.y, { steps: 5 });
    await page.mouse.up();
    await expect(panel).toBeVisible();
  }

  await panel.getByLabel("Group name").fill("Still covered");
  await page.mouse.click(margin.x, margin.y);
  await expect(panel).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit Still covered" })).toBeFocused();

  // The text of the tips is empty space too.
  await tips.getByText("Editing tips").click();
  await page.getByRole("button", { name: "Edit Still covered" }).click();
  await tips.locator("p").click({ position: { x: 5, y: 5 } });
  await expect(panel).toHaveCount(0);
});

test("on a tablet a tap on empty space closes the panel, and a phone has no move button", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 768, height: 900 },
    hasTouch: true,
  });
  try {
    const page = await context.newPage();
    await editNewGroup(page, "Tapped");
    const panel = page.locator(".varanda-editor-panel");
    const move = panel.getByRole("button", { name: /^Move panel/ });
    await page.getByRole("button", { name: "Edit Tapped" }).tap();
    await expect(move).toBeVisible();

    await page.touchscreen.tap(5, 895);
    await expect(panel).toHaveCount(0);

    await page.setViewportSize({ width: 375, height: 667 });
    await page.getByRole("button", { name: "Edit Tapped" }).tap();
    await expect(panel).toBeVisible();
    await expect(move).toBeHidden();
  } finally {
    await context.close();
  }
});
