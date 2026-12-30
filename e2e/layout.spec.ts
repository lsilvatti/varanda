import { expect, type Page } from "@playwright/test";
import { password } from "./administrator.ts";
import { openSection } from "./settings.ts";
import { test } from "./test.ts";

// Without a visible scrollbar, a screen that moves sideways because of one would go unnoticed.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

const frame = (page: Page) =>
  page.evaluate(() => {
    const box = (selector: string) => {
      const { x, y, width, height } =
        document.querySelector(selector)?.getBoundingClientRect() ?? new DOMRect();
      return { x, y, width, height };
    };
    const firstVisible = [...document.querySelectorAll("main > *")].find((element) => {
      const { width, height } = element.getBoundingClientRect();
      return width > 1 && height > 1;
    });
    const { x, y, width } = firstVisible?.getBoundingClientRect() ?? new DOMRect();
    return {
      brand: box(".varanda-brand"),
      bar: box(".varanda-bar"),
      menu: box(".varanda-menu-button"),
      content: { x, y, width },
    };
  });

for (const [device, viewport] of [
  ["computer", { width: 1280, height: 720 }],
  ["phone", { width: 390, height: 780 }],
] as const) {
  test(`nothing jumps from one screen to the next on a ${device}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.locator(".varanda-service").first()).toBeVisible();
    const onPage = await frame(page);
    expect(onPage.brand.height).toBe(onPage.menu.height);
    expect(onPage.bar.height).toBe(onPage.menu.height);

    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("link", { name: "Edit page" }).click();
    await expect(page.getByRole("heading", { name: "Editing the page" })).toBeVisible();
    const onEditor = await frame(page);
    if (device === "computer") {
      expect(onEditor).toEqual(onPage);
    } else {
      // On a phone, the editor bar wraps its tools to a second row without shifting anything sideways.
      expect(onEditor.brand).toEqual(onPage.brand);
      expect(onEditor.menu).toEqual(onPage.menu);
      expect({ x: onEditor.bar.x, y: onEditor.bar.y, width: onEditor.bar.width }).toEqual({
        x: onPage.bar.x,
        y: onPage.bar.y,
        width: onPage.bar.width,
      });
      expect(onEditor.bar.height).toBeGreaterThan(onPage.bar.height);
      expect({ x: onEditor.content.x, width: onEditor.content.width }).toEqual({
        x: onPage.content.x,
        width: onPage.content.width,
      });
    }

    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("link", { name: "Settings" }).click();
    await expect(page.getByRole("navigation", { name: "Sections" })).toBeVisible();
    expect(await frame(page)).toEqual(onPage);

    // The top stays in sight, and nothing is wider than the screen.
    await openSection(page, "Theme");
    await page.mouse.move(200, 400);
    await page.mouse.wheel(0, 600);
    await expect.poll(async () => (await frame(page)).content.y).toBeLessThan(onPage.content.y);
    const scrolled = await frame(page);
    if (device === "computer") {
      expect(scrolled.bar).toEqual(onPage.bar);
    } else {
      // On a phone, the name and menu scroll away while the title bar stays compact at the top.
      expect(scrolled.brand.y + scrolled.brand.height).toBeLessThanOrEqual(0);
      expect(scrolled.bar.y).toBeGreaterThanOrEqual(0);
      expect(scrolled.bar.y).toBeLessThan(onPage.bar.y);
      expect(scrolled.bar.width).toBe(onPage.bar.width);
    }
    const hiddenWidth = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(hiddenWidth).toBeLessThanOrEqual(0);
  });
}
