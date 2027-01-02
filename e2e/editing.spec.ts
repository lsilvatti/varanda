import { expect, type Page } from "@playwright/test";
import { editingHeaders, logIn, logInOnly, password, unlockEditing } from "./administrator.ts";
import { openSection } from "./settings.ts";
import { test } from "./test.ts";

const gearOf = (page: Page) => page.locator(".varanda-menu-button");

test("the gear asks for the password, becomes the menu, and logging out undoes it", async ({
  page,
}) => {
  await page.goto("/");
  await logInOnly(page);
  const gear = page.getByRole("button", { name: "Unlock editing" });
  const menu = page.getByRole("navigation", { name: "Menu" });
  await expect(gear).toHaveCSS("opacity", "0.5");
  await expect(gear).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(gear).toHaveCSS("box-shadow", "none");
  await expect(page.getByRole("button", { name: "Menu" })).toHaveCount(0);

  await gear.click();
  const dialog = page.getByRole("dialog", { name: "Unlock editing" });
  await expect(dialog.getByLabel("Editing password")).toBeFocused();
  await page.keyboard.type("wrong");
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("alert")).toHaveText("Wrong password.");
  await dialog.getByLabel("Editing password").fill(password);
  await page.keyboard.press("Enter");

  await expect(menu).toBeVisible();
  await expect(menu).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
  await expect(gearOf(page)).toHaveCSS("opacity", "1");
  await expect(gearOf(page)).not.toHaveCSS("box-shadow", "none");

  // For as long as the page is open, and no longer.
  await page.reload();
  await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
  const another = await page.context().newPage();
  await another.goto("/");
  await expect(another.getByRole("button", { name: "Unlock editing" })).toBeVisible();
  await another.close();

  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(gear).toBeVisible();
  await expect(page.getByRole("link", { name: "Plex" })).toBeVisible();
  await page.goto("/settings");
  await expect(page.getByLabel("Installation name")).toHaveCount(0);
  await expect(page.getByLabel("Editing password")).toBeVisible();
});

test("the gear has room of its own at any width, and stays there while the page scrolls", async ({
  page,
}) => {
  await page.goto("/");
  await logIn(page);
  const before = await (await page.request.get("/api/page")).json();
  const save = async (from: object, to: object) =>
    expect(
      (
        await page.request.put("/api/page", {
          headers: await editingHeaders(page),
          data: { before: from, after: to },
        })
      ).ok(),
    ).toBe(true);
  let saved = before;
  try {
    for (const width of ["normal", "wide", "full"]) {
      const after = { ...saved, width };
      await save(saved, after);
      saved = after;
      for (const size of [1920, 1440, 1280, 1264, 1200, 800, 390]) {
        // Short, so that there is something to scroll.
        await page.setViewportSize({ width: size, height: 320 });
        await page.goto("/");
        await expect(page.locator(".varanda-block").first()).toBeVisible();
        const label = `${width} page, ${size}px`;
        const still = await gearOf(page).boundingBox();
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        expect(await gearOf(page).boundingBox(), label).toEqual(still);

        const { gear, blocks } = await page.evaluate(() => {
          const box = (element: Element) => element.getBoundingClientRect().toJSON() as DOMRect;
          const button = document.querySelector(".varanda-menu-button") as Element;
          return {
            gear: box(button),
            blocks: [...document.querySelectorAll(".varanda-block")].map(box),
          };
        });
        const right = Math.max(...blocks.map((block) => block.right));
        const bottom = Math.max(...blocks.map((block) => block.bottom));
        expect(right <= gear.left || bottom <= gear.top, label).toBe(true);
      }
    }
  } finally {
    await save(saved, before);
  }
});

test("the gear can stay out of sight until the pointer is over it", async ({ page }) => {
  await page.goto("/settings/access");
  await logIn(page);
  const box = page.getByLabel("Hide the editing button");
  const save = page.getByRole("button", { name: "Save", exact: true });
  await box.check();
  await save.click();
  await expect(save).toBeDisabled();
  await page.getByRole("link", { name: "Back to the page" }).click();
  // Unlocked, it is always in sight.
  await expect(gearOf(page)).toHaveCSS("opacity", "1");

  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await page.mouse.move(200, 200);
  await expect(gearOf(page)).toHaveCSS("opacity", "0");
  await expect(gearOf(page)).toHaveCSS("transition-timing-function", /ease-in-out/);
  await gearOf(page).hover();
  await expect(gearOf(page)).toHaveCSS("opacity", "1");

  await unlockEditing(page);
  await page.goto("/settings/access");
  await box.uncheck();
  await save.click();
  await expect(save).toBeDisabled();
});

test("editing can have a password of its own", async ({ page }) => {
  const own = "only for editing";
  await page.goto("/settings/access");
  await logIn(page);
  const open = page.getByRole("button", { name: "Change editing password" });
  const dialog = page.getByRole("dialog", { name: "Change editing password" });
  const submit = dialog.getByRole("button", { name: "Change editing password" });
  await open.click();
  await dialog.getByLabel("Current editing password").fill(password);
  await dialog.getByLabel("New editing password").fill(own);
  await dialog.getByLabel("Repeat the new password").fill(own);
  await submit.click();
  await expect(page.getByText("Editing password changed.")).toBeVisible();

  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await unlockEditing(page, { editingPassword: own });

  await page.goto("/settings/access");
  await openSection(page, "Access and editing");
  await open.click();
  await dialog.getByLabel("Current editing password").fill(own);
  await dialog.getByLabel("Use the password of the login again").check();
  await submit.click();
  await expect(page.getByText("the same password as the login")).toBeVisible();
});
