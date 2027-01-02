import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { editingHeaders, logIn } from "./administrator.ts";
import { openSection } from "./settings.ts";
import { test } from "./test.ts";

test.use({ contextOptions: { reducedMotion: "no-preference" } });

const service = (name: string) => ({
  id: randomUUID(),
  name,
  url: "http://localhost:3100/api/health",
  shownAs: "banner",
  size: null,
  surface: {},
  isChecked: false,
  isShortcut: false,
  icon: null,
  hasIconBackground: false,
  checkAddress: null,
  acceptsInvalidCertificate: false,
  integration: null,
});

/**
 * Puts a Group for each name before what is on the Page, with a Service in each. Nothing is taken
 * from the Page, because an image that no Service uses is deleted and could not come back.
 */
async function openPageWith(page: Page, names: string[]) {
  await page.goto("/");
  await logIn(page);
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
    headers: await editingHeaders(page),
    data: { before, after: { ...before, blocks: [...blocks, ...before.blocks] } },
  });
  expect(saved.ok()).toBe(true);
  await page.reload();
  await expect(page.getByRole("region", { name: names[0] })).toBeVisible();
  return async () => {
    const current = await (await page.request.get("/api/page")).json();
    const restored = await page.request.put("/api/page", {
      headers: await editingHeaders(page),
      data: { before: current, after: before },
    });
    expect(restored.ok(), await restored.text()).toBe(true);
  };
}

test("a Service rises under the pointer without slipping away from it", async ({ page }) => {
  const restore = await openPageWith(page, ["Attic"]);
  const item = page.locator('.varanda-service[data-name="Attic service"]');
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

test("a moved Block and a moved Service slide from where they were", async ({ page }) => {
  const restore = await openPageWith(page, ["Attic", "Cellar", "Garage"]);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Edit page" }).click();
  await expect(page.getByRole("button", { name: "Move Garage", exact: true })).toBeVisible();
  await page.addStyleTag({ content: ":root { --varanda-motion-normal: 60s }" });
  const left = async (name: string) =>
    Math.round((await page.locator(`.varanda-block[data-name="${name}"]`).boundingBox())?.x ?? 0);
  const [attic, cellar, garage] = [await left("Attic"), await left("Cellar"), await left("Garage")];
  expect(cellar).toBeGreaterThan(attic);

  await page.getByRole("button", { name: "Move Attic", exact: true }).press("ArrowRight");
  // A minute long, so both have hardly left.
  expect(Math.abs((await left("Attic")) - attic)).toBeLessThan(20);
  expect(Math.abs((await left("Cellar")) - cellar)).toBeLessThan(20);
  expect(await left("Garage")).toBe(garage);
  await expect(page.getByRole("button", { name: "Move Attic", exact: true })).toBeFocused();

  const finish = () =>
    page.evaluate(() => {
      for (const animation of document.getAnimations()) animation.finish();
    });
  await finish();
  expect(await left("Attic")).toBe(cellar);
  expect(await left("Cellar")).toBe(attic);

  // From one Block to the next, and back with Undo.
  const service = page.locator('.varanda-service[data-name="Attic service"]');
  const start = await service.boundingBox();
  await page.getByRole("button", { name: "Move Attic service" }).press("ArrowRight");
  const leaving = await service.boundingBox();
  expect(
    Math.hypot((leaving?.x ?? 0) - (start?.x ?? 0), (leaving?.y ?? 0) - (start?.y ?? 0)),
  ).toBeLessThan(20);
  await finish();
  expect((await service.boundingBox())?.x).toBeGreaterThan((start?.x ?? 0) + 100);
  await page.keyboard.press("Control+z");
  await finish();
  expect(await service.boundingBox()).toEqual(start);

  await page.addStyleTag({ content: ":root { --varanda-motion-normal: 0s }" });
  await page.getByRole("link", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Leave without saving" }).click();
  await restore();
});

test("one screen fades into the next, and one Theme into another", async ({ page }) => {
  const restore = await openPageWith(page, ["Attic"]);
  await page.evaluate(() => {
    const original = document.startViewTransition.bind(document);
    Object.assign(window, { crossfades: 0 });
    document.startViewTransition = (update) => {
      (window as unknown as { crossfades: number }).crossfades += 1;
      return original(update);
    };
  });
  const crossfades = () =>
    page.evaluate(() => (window as unknown as { crossfades: number }).crossfades);
  const themeOf = () => page.locator("html").getAttribute("data-theme");

  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.locator('[data-screen="settings"]')).toBeVisible();
  expect(await crossfades()).toBe(1);

  const { choice } = await (await page.request.get("/api/appearance")).json();
  const before = await themeOf();
  await openSection(page, "Theme");
  const next = before === "night" ? "Morning" : "Night";
  await page.getByRole("radio", { name: next }).check();
  expect(await crossfades()).toBe(1);
  await page.getByRole("button", { name: "Save" }).click();
  await expect.poll(themeOf).toBe(next.toLowerCase());
  expect(await crossfades()).toBe(2);

  await page.getByRole("link", { name: "Back to the page" }).click();
  await expect(page.locator('[data-screen="page"]')).toBeVisible();
  expect(await crossfades()).toBe(3);
  const restored = await page.request.put("/api/theme-choice", {
    headers: await editingHeaders(page),
    data: choice,
  });
  expect(restored.ok()).toBe(true);
  await restore();
});
