import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { password } from "./administrator.ts";
import { test } from "./test.ts";

test.use({ contextOptions: { reducedMotion: "no-preference" } });

const service = (name: string) => ({
  id: randomUUID(),
  name,
  url: "http://localhost:3100/api/health",
  shownAs: "banner",
  surface: {},
  isChecked: false,
  isShortcut: false,
  icon: null,
  hasIconBackground: false,
  checkAddress: null,
  acceptsInvalidCertificate: false,
});

/** A Page of its own, with a Group for each name, and a Service in each. */
async function openPageWith(page: Page, names: string[]) {
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
  const before = await (await page.request.get("/api/page")).json();
  const blocks = names.map((name) => ({
    kind: "group",
    id: randomUUID(),
    name,
    columns: 4,
    isCollapsible: false,
    background: null,
    hasNameBackground: true,
    serviceSurface: {},
    services: [service(`${name} service`)],
  }));
  const saved = await page.request.put("/api/page", {
    data: { before, after: { ...before, blocks } },
  });
  expect(saved.ok()).toBe(true);
  await page.reload();
  await expect(page.getByRole("region", { name: names[0] })).toBeVisible();
  return async () => {
    const current = await (await page.request.get("/api/page")).json();
    await page.request.put("/api/page", { data: { before: current, after: before } });
  };
}

test("a Service rises under the pointer without slipping away from it", async ({ page }) => {
  const restore = await openPageWith(page, ["Attic"]);
  const item = page.locator(".varanda-service");
  const translate = () => item.evaluate((element) => getComputedStyle(element).translate);
  const box = await item.boundingBox();
  if (!box) throw new Error("The Service is not in sight.");

  expect(await translate()).toBe("none");
  // On the last row of pixels, which the Service leaves as it rises.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 0.5);
  await expect.poll(translate).toBe("0px -2px");
  await page.mouse.move(box.x + box.width / 2 + 5, box.y + box.height - 0.5);
  expect(await item.evaluate((element) => element.matches(":hover"))).toBe(true);

  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await translate()).toBe("none");
  await restore();
});

test("a button answers to the pointer and to a press", async ({ page }) => {
  const restore = await openPageWith(page, ["Attic"]);
  const menu = page.getByRole("button", { name: "Menu" });
  const look = () => menu.evaluate((element) => getComputedStyle(element).backgroundImage);
  const still = await look();
  await menu.hover();
  await expect.poll(look).not.toBe(still);
  await page.waitForTimeout(150);
  const hovered = await look();
  await page.mouse.down();
  await expect.poll(look).not.toBe(hovered);
  await page.mouse.up();
  await restore();
});

/** The names of what is moving in an element and everything it holds. */
const movingIn = (page: Page, selector: string) =>
  page
    .locator(selector)
    .evaluate((element) =>
      element
        .getAnimations({ subtree: true })
        .map((animation) =>
          animation instanceof CSSAnimation
            ? animation.animationName
            : (animation as CSSTransition).transitionProperty,
        ),
    );

test("what opens comes in, takes Escape at once, and stays still with less motion", async ({
  page,
}) => {
  const restore = await openPageWith(page, ["Attic", "Cellar"]);
  // Slow enough to look at on the way.
  await page.addStyleTag({ content: ":root { --varanda-motion-normal: 5s }" });

  await page.getByRole("button", { name: "Menu" }).click();
  expect(await movingIn(page, "#main-menu")).toContain("opacity");
  await page.keyboard.press("Escape");
  await expect(page.locator("#main-menu")).toBeHidden();
  await expect(page.getByRole("button", { name: "Menu" })).toBeFocused();

  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Edit page" }).click();
  await page.getByRole("button", { name: "Edit Attic", exact: true }).click();
  expect(await movingIn(page, ".varanda-editor-panel")).toContain("varanda-enter");
  await page.getByRole("button", { name: "Edit Cellar", exact: true }).click();
  expect(await movingIn(page, ".varanda-editor-panel")).not.toContain("varanda-enter");

  await page.getByLabel("Group name", { exact: true }).fill("Basement");
  await page.getByRole("link", { name: "Cancel" }).click();
  expect(await movingIn(page, "dialog")).toContain("varanda-enter");
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog")).toHaveCount(0);

  await page.addStyleTag({ content: ":root { --varanda-motion-normal: 0s }" });
  await page.getByRole("link", { name: "Cancel" }).click();
  expect(await movingIn(page, "dialog")).toEqual([]);
  await page.getByRole("button", { name: "Leave without saving" }).click();
  await restore();
});
