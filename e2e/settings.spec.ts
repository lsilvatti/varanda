import { expect, type Locator, type Page } from "@playwright/test";
import { password } from "./administrator.ts";
import { openSection } from "./settings.ts";
import { test } from "./test.ts";

test("the Administrator changes the settings", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();

  await openSection(page, "Page");
  await page.getByLabel("Seconds between Checks").fill("30");
  await page.getByLabel("Web search").selectOption("DuckDuckGo");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");

  await page.reload();
  await expect(page.getByLabel("Seconds between Checks")).toHaveValue("30");

  await page.getByRole("link", { name: "Back to the page" }).click();
  await page.getByRole("searchbox").fill("nothing has this name");
  await expect(page.getByRole("link", { name: /^Search the web/ })).toHaveAttribute(
    "href",
    "https://duckduckgo.com/?q=nothing+has+this+name",
  );
});

test("the chosen language replaces the browser's, also before login", async ({ page }) => {
  await page.goto("/settings");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await openSection(page, "General");
  await page.getByLabel("Language").selectOption("Português");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Salvo");

  // A browser that never saw this installation before.
  await page.context().clearCookies();
  await page.evaluate(() => localStorage.clear());
  await page.goto("/settings/general");
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.getByLabel("Idioma").selectOption("O mesmo do navegador");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
});

test("asks before leaving the settings with changes that were not saved", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  const name = page.getByLabel("Installation name");
  const back = page.getByRole("link", { name: "Back to the page" });
  const dialog = page.getByRole("dialog", { name: "Leave without saving the changes?" });

  await name.fill("Never saved");
  await back.click();
  await dialog.getByRole("button", { name: "Keep editing" }).click();
  await expect(page.locator("dialog")).toHaveCount(0);
  await expect(name).toHaveValue("Never saved");

  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await dialog.getByRole("button", { name: "Keep editing" }).click();
  await expect(page.locator("dialog")).toHaveCount(0);

  // The browser's own back button, and Escape in place of the button.
  await page.goBack();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog")).toHaveCount(0);
  await expect(page).toHaveURL("/settings");

  const closing = page.waitForEvent("dialog");
  await page.close({ runBeforeUnload: true });
  const warning = await closing;
  expect(warning.type()).toBe("beforeunload");
  await warning.dismiss();
  await expect(name).toHaveValue("Never saved");

  await back.click();
  await dialog.getByRole("button", { name: "Leave without saving" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: "Varanda" })).toBeVisible();

  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await back.click();
  await expect(page).toHaveURL("/");
});

test("networks are pasted, typed and removed, and only Save keeps them", async ({ page }) => {
  await page.goto("/settings");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await openSection(page, "Access without login");
  await page.getByText("I use a reverse proxy").click();
  const field = page.getByLabel("New proxy");
  const proxies = page.getByRole("list", { name: "Trusted proxies" }).getByRole("listitem");
  const save = page.getByRole("button", { name: "Save", exact: true });

  await field.focus();
  await field.evaluate((element) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text", "10.9.0.1\n10.9.0.2, 8.8.8.8");
    element.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }),
    );
  });
  await expect(proxies).toHaveText([
    /10\.9\.0\.1.*Applies once saved.*Only this address/,
    /10\.9\.0\.2.*Applies once saved.*Only this address/,
  ]);
  await expect(field).toHaveValue("8.8.8.8");
  await expect(page.getByText("Not private: 8.8.8.8.")).toBeVisible();

  await field.fill("10.9.0.3");
  await field.press("Enter");
  await expect(proxies).toHaveCount(3);
  await expect(field).toBeFocused();
  await expect(save).toBeEnabled();

  await page.getByRole("button", { name: "Remove 10.9.0.2" }).click();
  await expect(page.getByRole("button", { name: "Remove 10.9.0.3" })).toBeFocused();

  // Text left in the field is saved too.
  await field.fill("10.9.0.4");
  await save.click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await page.reload();
  // Starts open when there are saved proxies.
  await expect(proxies).toHaveText([
    /10\.9\.0\.1.*Only this address/,
    /10\.9\.0\.3.*Only this address/,
    /10\.9\.0\.4.*Only this address/,
  ]);
  await expect(page.getByText("Applies once saved")).toHaveCount(0);

  for (const last of ["1", "3", "4"]) {
    await page.getByRole("button", { name: `Remove 10.9.0.${last}` }).click();
  }
  await expect(field).toBeFocused();
  await save.click();
  await expect(page.getByRole("status")).toHaveText("Saved");

  // Long IPv6 addresses break into lines and nothing scrolls sideways at 320 px.
  await page.setViewportSize({ width: 320, height: 568 });
  const openField = page.getByLabel("New network");
  await openField.fill("fd7a:115c:a1e0:ab12:4843:cd96:626b:430b/128");
  await openField.press("Enter");
  await expect(
    page.getByRole("button", { name: "Remove fd7a:115c:a1e0:ab12:4843:cd96:626b:430b/128" }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => document.documentElement.clientWidth),
  );
  await page.getByRole("button", { name: "Discard" }).click();
});

/** Not behind the top, which stays in sight while the rest scrolls. */
async function isBelowTheTop(page: Page, element: Locator) {
  const bar = await page.locator(".varanda-bar").boundingBox();
  const box = await element.boundingBox();
  return Boolean(bar && box && box.y >= bar.y + bar.height);
}

test("Save leads to the first invalid field, out from under the top", async ({ page }) => {
  await page.goto("/settings");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  const name = page.getByLabel("Installation name");
  const networks = page.getByLabel("New network");
  const save = page.getByRole("button", { name: "Save", exact: true });

  await expect(save).toBeDisabled();
  await name.fill("   ");
  await openSection(page, "Access without login");
  await networks.fill("home");
  await openSection(page, "Theme");
  await page.mouse.wheel(0, 5000);
  await save.click();
  await expect(page).toHaveURL("/settings/general");
  await expect(name).toBeFocused();
  expect(await isBelowTheTop(page, name)).toBe(true);

  await name.fill("Varanda");
  await openSection(page, "Export and Import");
  await save.click();
  await expect(networks).toBeFocused();
  expect(await isBelowTheTop(page, networks)).toBe(true);
  await expect(page.getByRole("status")).toHaveCount(0);
});

test("when Save fails halfway, leads to the section that failed and keeps the rest", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  const name = page.getByLabel("Installation name");
  const interval = page.getByLabel("Seconds between Checks");
  const save = page.getByRole("button", { name: "Save", exact: true });
  const alert = page.getByRole("region", { name: "General" }).getByRole("alert");
  await openSection(page, "Page");
  const intervalBefore = await interval.inputValue();

  await interval.fill("45");
  await openSection(page, "General");
  await name.fill("Beach house");
  await page.getByLabel("Logo (optional)", { exact: true }).setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Not an image"),
  });
  await openSection(page, "Theme");
  await page.mouse.wheel(0, 5000);
  await save.click();
  await expect(alert).toBeFocused();
  await expect(alert).toContainText("Could not save: General. This image was not accepted.");
  expect(await isBelowTheTop(page, alert)).toBe(true);
  await expect(page.getByText("Unsaved changes", { exact: true })).toBeVisible();
  const { checkIntervalInSeconds } = await (await page.request.get("/api/settings")).json();
  expect(checkIntervalInSeconds).toBe(45);

  await page.getByRole("button", { name: "Remove Logo" }).click();
  await expect(name).toHaveValue("Beach house");
  await save.click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(page).toHaveTitle("Settings — Beach house");

  await name.fill("Varanda");
  await openSection(page, "Page");
  await interval.fill(intervalBefore);
  await save.click();
  await expect(page.getByRole("status")).toHaveText("Saved");
});

test("Discard brings the saved values back, also on the narrowest phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/settings");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await openSection(page, "General");
  const name = page.getByLabel("Installation name");
  await expect(name).toHaveValue("Varanda");

  await name.fill("Never saved");
  const bar = page.locator(".varanda-bar");
  const title = bar.locator(".varanda-title");
  const unsaved = page.getByText("Unsaved changes", { exact: true });
  const discard = page.getByRole("button", { name: "Discard" });
  await expect(title).toHaveText("General");
  expect(await title.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
  await expect(unsaved).toBeInViewport({ ratio: 1 });
  expect((await unsaved.boundingBox())?.width ?? 0).toBeGreaterThan(50);
  await expect(discard).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeInViewport({
    ratio: 1,
  });
  expect(await bar.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);

  await discard.click();
  await expect(name).toHaveValue("Varanda");
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
  await page.getByRole("link", { name: "Back to the sections" }).click();
  await page.getByRole("link", { name: "Back to the page" }).click();
  await expect(page).toHaveURL("/");
});

test("on narrow phones, titles stay whole in Portuguese and focused fields clear the header", async ({
  browser,
}) => {
  const context = await browser.newContext({ locale: "pt-BR" });
  const page = await context.newPage();
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/settings/general");
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  const name = page.getByLabel("Nome da instalação");
  await expect(name).toHaveValue("Varanda");

  await name.fill("   ");
  const title = page.locator(".varanda-bar .varanda-title");
  await expect(title).toHaveText("Geral");
  expect(await title.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
  const unsaved = page.getByText("Alterações não salvas", { exact: true });
  await expect(unsaved).toBeInViewport({ ratio: 1 });

  for (const viewport of [
    { width: 320, height: 568 },
    { width: 375, height: 812 },
  ]) {
    await page.setViewportSize(viewport);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(name).toBeFocused();
    const layout = await page.evaluate(() => {
      const header = document.querySelector(".varanda-header")?.getBoundingClientRect();
      const backdrop = document.querySelector(".varanda-header-backdrop")?.getBoundingClientRect();
      const input = document.activeElement as HTMLInputElement | null;
      const label = input ? document.querySelector(`label[for="${input.id}"]`) : null;
      if (!header || !backdrop || !input || !label) throw new Error("Expected header and field");
      return {
        overhang: backdrop.bottom - header.bottom,
        backdropBottom: backdrop.bottom,
        headerBottom: header.bottom,
        labelTop: label.getBoundingClientRect().top,
        inputTop: input.getBoundingClientRect().top,
        inputBottom: input.getBoundingClientRect().bottom,
        viewportHeight: window.innerHeight,
      };
    });
    expect(layout.overhang).toBeLessThanOrEqual(12);
    expect(layout.labelTop).toBeGreaterThanOrEqual(layout.backdropBottom);
    expect(layout.inputTop).toBeGreaterThanOrEqual(layout.headerBottom);
    expect(layout.inputBottom).toBeLessThanOrEqual(layout.viewportHeight);
  }
  await context.close();
});

test("on wide screens, the menu stays in sight beside the section it opens", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  const name = page.getByLabel("Installation name");
  await expect(name).toHaveValue("Varanda");
  const nav = page.getByRole("navigation", { name: "Sections" });
  const boxOf = async (element: Locator) => {
    const box = await element.boundingBox();
    if (!box) throw new Error("Expected it to be in sight");
    return box;
  };

  await name.fill("Changed");
  await nav.getByRole("link", { name: "Theme" }).focus();
  await page.keyboard.press("Enter");

  const theme = page.getByRole("region", { name: "Theme" });
  const title = theme.getByRole("heading", { name: "Theme", exact: true });
  await expect(title).toBeFocused();
  await expect(page).toHaveURL("/settings/themes");
  await expect(name).toBeHidden();
  await expect(nav.getByRole("link", { name: "General (not saved)" })).toBeVisible();

  // High contrast replaces the colors of the Theme, and the menu still tells its links apart.
  await page.emulateMedia({ forcedColors: "active" });
  const backgroundOf = (element: Locator) =>
    element.evaluate((part) => getComputedStyle(part).backgroundColor);
  const menuBackground = await backgroundOf(nav);
  expect(await backgroundOf(nav.getByRole("link", { name: "Theme" }))).not.toBe(menuBackground);
  expect(await backgroundOf(nav.locator(".varanda-side-menu-mark"))).not.toBe(menuBackground);
  await page.emulateMedia({ forcedColors: null });

  const menuBefore = await boxOf(nav);
  const section = await boxOf(theme);
  expect(menuBefore.width).toBe(240);
  expect(section.y).toBe(menuBefore.y);
  expect(section.x).toBeGreaterThan(menuBefore.x + menuBefore.width);
  await page.mouse.move(800, 500);
  await page.mouse.wheel(0, 5000);
  await expect.poll(async () => (await boxOf(theme)).y).toBeLessThan(section.y);
  expect((await boxOf(nav)).y).toBe(menuBefore.y);

  // Another section starts at its top, wherever the last one was.
  await nav.getByRole("link", { name: "Custom code" }).click();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(await isBelowTheTop(page, page.getByRole("heading", { name: "Custom code" }))).toBe(true);

  // In a short window, the menu scrolls by itself.
  await page.setViewportSize({ width: 1280, height: 320 });
  const last = nav.getByRole("link", { name: "Export and Import" });
  await expect(last).not.toBeInViewport({ ratio: 1 });
  await last.focus();
  await expect(last).toBeInViewport({ ratio: 1 });

  // Both follow the narrowest wide screen, and below it the section takes the place of the menu.
  for (const [width, isBeside] of [
    [1024, true],
    [1023, false],
    [320, false],
  ] as const) {
    await page.setViewportSize({ width, height: 720 });
    await expect(nav).toBeVisible({ visible: isBeside });
    await expect(page.getByRole("region", { name: "Custom code" })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);
  }

  // The sections left nothing in the history, so the browser's back button leaves at once.
  await page.goBack();
  const question = page.getByRole("dialog", { name: "Leave without saving the changes?" });
  await question.getByRole("button", { name: "Leave without saving" }).click();
  await expect(page).toHaveURL("/");
});

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [768, 1024],
] as const) {
  test(`at ${width} pixels wide, a section takes the place of the list and gives it back`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("link", { name: "Settings" }).click();
    const nav = page.getByRole("navigation", { name: "Sections" });
    const title = page.locator(".varanda-bar .varanda-title");
    const save = page.getByRole("button", { name: "Save", exact: true });
    const isWithinTheWindow = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      );
    await expect(title).toHaveText("Settings");

    const links = nav.getByRole("link");
    await expect(links).toHaveCount(7);
    for (const link of await links.all()) {
      expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }
    const names = await links.allTextContents();
    for (const name of names) {
      await openSection(page, name);
      await expect(nav).toBeHidden();
      await expect(title).toHaveText(name);
      expect(
        await title.evaluate(({ scrollWidth, clientWidth }) => scrollWidth - clientWidth),
      ).toBe(0);
      expect(await isWithinTheWindow()).toBe(true);
    }

    await openSection(page, "General");
    await page.getByLabel("Installation name").fill("Changed");
    // The strip below the title stands in both views, with Save beside the title.
    for (const isOnList of [false, true]) {
      if (isOnList) await page.goBack();
      await expect(page).toHaveURL(isOnList ? "/settings" : "/settings/general");
      await expect(page.getByText("Unsaved changes", { exact: true })).toBeInViewport({ ratio: 1 });
      const discard = page.getByRole("button", { name: "Discard" });
      for (const button of [save, discard]) {
        await expect(button).toBeInViewport({ ratio: 1 });
        expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      }
      const [bar, saveBox] = [
        await page.locator(".varanda-bar").boundingBox(),
        await save.boundingBox(),
      ];
      expect((saveBox?.y ?? 0) - (bar?.y ?? 0)).toBeLessThan(10);
      expect(await isWithinTheWindow()).toBe(true);
    }
    await expect(nav.getByRole("link", { name: "General (not saved)" })).toBeFocused();

    // Turned on its side and back, or resized.
    await openSection(page, "Theme");
    await page.setViewportSize({ width: 1024, height: 768 });
    await expect(nav.getByRole("link", { name: "Theme" })).toHaveAttribute("aria-current", "page");
    await expect(title).toHaveText("Settings");
    await page.setViewportSize({ width, height });
    await expect(title).toHaveText("Theme");
    await expect(page.getByRole("region", { name: "Theme" })).toBeVisible();

    await page.getByRole("link", { name: "Back to the sections" }).click();
    await expect(page).toHaveURL("/settings");
    await page.getByRole("link", { name: "Back to the page" }).click();
    await page.getByRole("button", { name: "Leave without saving" }).click();
    await expect(page).toHaveURL("/");
  });
}

for (const width of [320, 390, 768, 1024, 1440]) {
  test(`at ${width} pixels wide, Save leads from another section to the invalid value`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/settings/general");
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    const name = page.getByLabel("Installation name");
    const unsaved = page.getByText("Unsaved changes", { exact: true });
    const isWithinTheWindow = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      );
    await name.fill("   ");

    for (const section of [
      "Page",
      "Access without login",
      "Theme",
      "Integrations",
      "Custom code",
      "Export",
    ]) {
      await openSection(page, section);
      await expect(name).toBeHidden();
      expect(await isWithinTheWindow(), section).toBe(true);
    }
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page).toHaveURL("/settings/general");
    await expect(name).toBeFocused();
    expect(await isBelowTheTop(page, name)).toBe(true);

    // Into the other layout and back, with what was typed still unsaved.
    for (const next of [width < 1024 ? 1440 : 390, width]) {
      await page.setViewportSize({ width: next, height: 800 });
      await expect(name).toHaveValue("   ");
      await expect(unsaved).toBeInViewport({ ratio: 1 });
      expect(await isWithinTheWindow(), `resized to ${next}`).toBe(true);
    }
  });
}

test("a window narrowed while a field has the focus keeps both, without an address", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  const name = page.getByLabel("Installation name");
  await name.fill("Chang");

  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(page.getByRole("link", { name: "Back to the sections" })).toBeVisible();
  await expect(name).toBeFocused();
  await page.keyboard.type("ed");
  await expect(name).toHaveValue("Changed");

  // The list was never shown, and going back still leads to it.
  await page.goBack();
  await expect(page.getByRole("navigation", { name: "Sections" })).toBeVisible();
  await expect(page).toHaveURL("/settings");
});

test("on narrow screens, going back closes a window before it leaves the section", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/settings");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await openSection(page, "Custom code");
  await page.getByRole("button", { name: "Add CSS" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();

  await page.goBack();
  await expect(page.locator("dialog")).toHaveCount(0);
  await expect(page).toHaveURL("/settings/code");
  await expect(page.getByRole("button", { name: "Add CSS" })).toBeVisible();

  await page.goBack();
  await expect(page.getByRole("navigation", { name: "Sections" })).toBeVisible();
});

test("keeps heading hierarchy, choice option height and Create a Theme layout across viewports", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByLabel("Installation name")).toHaveValue("Varanda");

  for (const viewport of [
    { width: 375, height: 812 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    // The arrow to the list comes and goes a moment after the window changes.
    await expect(page.getByRole("link", { name: "Back to the sections" })).toBeVisible({
      visible: viewport.width < 1024,
    });
    await openSection(page, "Theme");
    const sizes = await page.evaluate(() => {
      const sizeOf = (selector: string) => {
        const element = document.querySelector(selector);
        if (!element) throw new Error(`Missing ${selector}`);
        return Number.parseFloat(getComputedStyle(element).fontSize);
      };
      return {
        h1: sizeOf("h1"),
        h2: sizeOf("h2"),
        h3: sizeOf("h3"),
        h4: sizeOf("h4"),
      };
    });
    expect(sizes.h1).toBeGreaterThan(sizes.h2);
    expect(sizes.h2).toBeGreaterThanOrEqual(sizes.h3);
    expect(sizes.h3).toBeGreaterThan(sizes.h4);
  }

  await openSection(page, "Page");
  // Those of the other sections are hidden, and have no height.
  const choiceHeights = await page
    .locator(".varanda-choice-option:visible")
    .evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().height));
  expect(choiceHeights.length).toBeGreaterThan(0);
  for (const height of choiceHeights) {
    expect(height).toBeGreaterThanOrEqual(40);
  }

  // High contrast replaces the colors of the Theme, and the chosen option still stands out.
  await page.emulateMedia({ forcedColors: "active" });
  const [chosen, field] = await page.getByRole("radio", { name: "Celsius" }).evaluate((radio) => {
    const backgroundOf = (selector: string) => {
      const element = radio.closest(selector);
      return element && getComputedStyle(element).backgroundColor;
    };
    return [backgroundOf(".varanda-choice-option:has(:checked)"), backgroundOf(".varanda-choice")];
  });
  expect(chosen).toBeTruthy();
  expect(chosen).not.toBe(field);
  await page.emulateMedia({ forcedColors: null });

  await openSection(page, "Theme");
  await page.setViewportSize({ width: 320, height: 568 });
  const createTheme = page.getByRole("button", { name: "Create a Theme" });
  await createTheme.scrollIntoViewIfNeeded();
  await expect(createTheme).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => document.documentElement.clientWidth),
  );
});

/** How many of the things side by side stand on the first line. */
const onFirstLine = (columns: Locator) =>
  columns.evaluate((element) => {
    const tops = [...element.children].map((child) => child.getBoundingClientRect().top);
    return tops.filter((top) => top === tops[0]).length;
  });

test("fields, Theme cards and adding a network follow the width of the section", async ({
  page,
}) => {
  // With its own address, the section stays open however narrow the window gets.
  await page.goto("/settings/general");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  const fields = page
    .getByRole("region", { name: "General" })
    .locator(".varanda-settings-pair")
    .first();
  const cards = page
    .getByRole("group", { name: "Choose a theme" })
    .locator(".varanda-columns")
    .first();
  const network = page.getByLabel("New network");
  const add = page.getByRole("button", { name: "Add network" });
  const boxOf = async (element: Locator) => {
    const box = await element.boundingBox();
    if (!box) throw new Error("Expected it to be in sight");
    return box;
  };

  // Beside the menu, a window 1024 pixels wide leaves the section as wide as a tablet does.
  for (const [width, fieldsPerLine, cardsPerLine, isBeside] of [
    [320, 1, 1, false],
    [390, 1, 1, false],
    [768, 2, 2, true],
    [1024, 2, 2, true],
    // A common laptop, which keeps the four Theme cards on a line.
    [1280, 2, 4, true],
    [1440, 2, 4, true],
  ] as const) {
    await page.setViewportSize({ width, height: 800 });
    // The arrow to the list comes and goes a moment after the window changes.
    await expect(page.getByRole("link", { name: "Back to the sections" })).toBeVisible({
      visible: width < 1024,
    });
    await openSection(page, "General");
    await expect.poll(() => onFirstLine(fields), `fields at ${width} px`).toBe(fieldsPerLine);
    await openSection(page, "Theme");
    await expect.poll(() => onFirstLine(cards), `cards at ${width} px`).toBe(cardsPerLine);

    await openSection(page, "Access without login");
    const field = await boxOf(network);
    const button = await boxOf(add);
    if (isBeside) {
      expect(button.y, `button at ${width} px`).toBe(field.y);
      expect(button.x).toBeGreaterThan(field.x + field.width);
    } else {
      expect(button.y, `button at ${width} px`).toBeGreaterThan(field.y + field.height);
      expect({ x: button.x, width: button.width }).toEqual({ x: field.x, width: field.width });
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);
  }
});
