import { text } from "node:stream/consumers";
import { expect, type Locator, type Page } from "@playwright/test";
import { logIn } from "./administrator.ts";
import { colorText } from "./colors.ts";
import { openSection } from "./settings.ts";
import { test } from "./test.ts";

// The browser may run in another place than the tests, so its time zone is fixed.
test.use({ timezoneId: "UTC" });

const wallpaper = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><rect width="9" height="9" fill="#246"/></svg>',
);

async function save(page: Page) {
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
}

test("the Administrator chooses and creates Themes", async ({ page, browser }) => {
  const document = page.locator("html");
  await page.goto("/");
  await logIn(page);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await openSection(page, "Theme");

  await page
    .getByRole("group", { name: "Choose a theme" })
    .getByRole("radio", { name: "Night" })
    .check();
  await save(page);
  await expect(document).toHaveAttribute("data-theme", "night");

  await page.getByRole("button", { name: "Create a Theme" }).click();
  await page.getByLabel("Theme name").fill("Ocean");
  await page.getByRole("radio", { name: "Dark", exact: true }).check();
  await colorText(page, "Primary color").fill("#00aaff");
  await page.getByRole("tab", { name: "Background" }).click();
  await page.getByRole("radio", { name: "Image" }).check();
  // A required Theme image cannot be skipped: Save opens its tab and focuses the picker.
  const themeDialog = page.getByRole("dialog", { name: "Create a Theme" });
  await expect(themeDialog.getByRole("button", { name: "Choose image" })).toBeVisible();
  await page.getByRole("tab", { name: "Surfaces" }).click();
  await themeDialog.getByRole("button", { name: "Save Theme" }).click();
  await expect(themeDialog.getByRole("button", { name: "Choose image" })).toBeVisible();
  await expect(themeDialog.getByText("Choose an image for this background.")).toBeVisible();
  await expect(themeDialog.getByRole("button", { name: "Choose image" })).toBeFocused();
  await page
    .getByLabel("Image file")
    .setInputFiles({ name: "sea.svg", mimeType: "image/svg+xml", buffer: wallpaper });
  await expect(themeDialog.getByRole("button", { name: "Replace image" })).toBeVisible();
  await expect(themeDialog.getByText("sea.svg")).toBeVisible();
  await page.getByLabel("Image fill").selectOption("Repeat");
  await page.getByLabel("Background blur").fill("12");
  await page.getByLabel("Dim the image").check();
  await page.getByLabel("Overlay opacity").fill("60");
  const dimmed = /^\s*linear-gradient\(rgb\(0 0 0 \/ 60%\) 0 0\), url\(.*repeat/;
  await expect(themeDialog.locator('span[aria-hidden="true"]')).toHaveCSS(
    "--varanda-wallpaper",
    dimmed,
  );
  await page.getByRole("button", { name: "Save Theme" }).click();
  await page.getByRole("radio", { name: "Ocean" }).check();
  await save(page);
  await expect(document).toHaveAttribute("data-theme", /^[0-9a-f-]{36}$/);
  await expect(document).toHaveCSS("--varanda-primary", "#00aaff");
  await expect(document).toHaveCSS("--varanda-wallpaper", /\/api\/images\/.*repeat/);
  await expect(document).toHaveCSS("--varanda-wallpaper", dimmed);

  // Whoever is not logged in sees the same wallpaper.
  const visit = await browser.newContext();
  const login = await visit.newPage();
  await login.goto("/");
  await expect(login.getByLabel("Password")).toBeVisible();
  await expect(login.locator("html")).toHaveCSS("--varanda-wallpaper", dimmed);
  // Painted, and not only set: an invalid value would leave no image at all.
  const painted = await login
    .locator("body")
    .evaluate((body) => getComputedStyle(body, "::before").backgroundImage);
  expect(painted).toMatch(/^linear-gradient\(rgba\(0, 0, 0, 0\.6\).*url\(/);
  await visit.close();

  // Editing from the custom Theme card supports gradients and cobogó opening colors too.
  await page.getByRole("button", { name: "Edit Ocean" }).click();
  await page.getByLabel("Theme name").fill("Deep Ocean");
  await page.getByRole("tab", { name: "Background" }).click();
  await page.getByRole("radio", { name: "Gradient" }).check();
  await colorText(page, "Color 1").fill("001122");
  // The short form counts once the field is left, which pressing Save does.
  await colorText(page, "Color 2").fill("046");
  await page.getByRole("button", { name: "Save Theme" }).click();
  await expect(page.getByRole("radio", { name: "Deep Ocean" })).toBeChecked();
  // Beside the menu, the cards still have room for the picture and the four buttons.
  for (const width of [1440, 1024, 1280]) {
    await page.setViewportSize({ width, height: 720 });
    const crowded = await page
      .getByRole("group", { name: "Choose a theme" })
      .locator(".varanda-columns *")
      .evaluateAll(
        (parts) =>
          parts.filter(
            (part) =>
              getComputedStyle(part).overflowX === "visible" &&
              part.scrollWidth > part.clientWidth + 1,
          ).length,
      );
    expect(crowded, `at ${width} px`).toBe(0);
  }
  await expect(document).toHaveCSS(
    "--varanda-wallpaper",
    /linear-gradient\(135deg, #001122, #004466\)/,
  );

  // The login screen looks the same, although nobody is logged in.
  await page.context().clearCookies();
  await page.evaluate(() => localStorage.clear());
  await page.goto("/");
  await expect(page.getByLabel("Password")).toBeVisible();
  await expect(document).toHaveCSS("--varanda-primary", "#00aaff");

  await logIn(page);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await openSection(page, "Theme");
  await page.getByRole("radio", { name: "Morning" }).check();
  await save(page);
  await expect(document).toHaveAttribute("data-scheme", "light");
  await page.getByRole("button", { name: "Delete Deep Ocean" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("radio", { name: "Deep Ocean" })).toHaveCount(0);
});

test("the Theme changes at the times the Administrator sets", async ({ page }) => {
  const document = page.locator("html");
  await page.clock.setFixedTime("2030-01-01T12:30:00Z");
  await page.goto("/");
  await logIn(page);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await openSection(page, "Theme");
  await page.getByLabel("Change with the time of day").check();
  await save(page);
  await expect(document).toHaveAttribute("data-theme", "afternoon-light");

  const times = page.getByLabel("Starts at");
  const themes = page.locator("[data-place]").getByLabel("Theme");
  await page.getByRole("button", { name: "Add a change" }).click();
  await expect(times.last()).toHaveValue("21:00");
  await expect(times.last()).toBeFocused();
  await expect(page.getByRole("button", { name: "Add a change" })).toHaveCount(0);
  // Beside the menu, the changes still have room for their buttons.
  for (const width of [1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 720 });
    const hidden = await page
      .locator("[data-place]")
      .evaluateAll((cards) => cards.filter((card) => card.scrollWidth > card.clientWidth).length);
    expect(hidden).toBe(0);
  }
  await times.last().fill("12:00");
  await expect(page.getByRole("alert")).toHaveText(/same time/);
  // Leaving the field put the added change beside the one with the same time.
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(times.nth(1)).toBeFocused();

  // A change goes to its place in the day once its time is filled in.
  await times.nth(2).fill("09:00");
  await times.nth(2).blur();
  await expect(themes.nth(1)).toHaveValue("night");
  await expect(times.nth(1)).toHaveValue("09:00");
  await page.getByRole("button", { name: "Remove Night (9:00 AM)" }).click();
  await page.getByRole("button", { name: "Remove Night (6:00 PM)" }).click();
  await expect(page.getByRole("button", { name: /^Remove/ })).toHaveCount(0);

  // A change that is moved takes the time of its new place.
  await page
    .getByRole("button", { name: "Move Afternoon, light (12:00 PM)", exact: true })
    .dragTo(page.getByRole("button", { name: "Move Morning (6:00 AM)", exact: true }));
  await expect(themes.first()).toHaveValue("afternoon-light");
  await expect(times.first()).toHaveValue("06:00");
  await page
    .getByRole("button", { name: "Move Afternoon, light (6:00 AM)", exact: true })
    .press("ArrowRight");
  await expect(themes.first()).toHaveValue("morning");
  await page.getByRole("button", { name: "Move Morning (6:00 AM) later" }).click();
  await expect(themes.first()).toHaveValue("afternoon-light");
  await expect(times.first()).toHaveValue("06:00");
  await page.getByRole("button", { name: "Move Morning (12:00 PM) earlier" }).click();
  await expect(themes.first()).toHaveValue("morning");

  await times.last().fill("12:45");
  await save(page);
  await expect(document).toHaveAttribute("data-theme", "morning");

  await page.reload();
  await expect(page.getByLabel("Starts at")).toHaveCount(2);
  await expect(page.getByLabel("Starts at").last()).toHaveValue("12:45");

  // Custom Themes can also be created and deleted while the schedule is on.
  await page.getByRole("button", { name: "Create a Theme" }).click();
  await page.getByLabel("Theme name").fill("Twilight");
  await page.getByRole("tab", { name: "Background" }).click();
  await colorText(page, "Wall color").fill("#1b2838");
  await colorText(page, "Top").fill("#66c0f4");
  await page.getByRole("button", { name: "Save Theme" }).click();
  await expect(themes.first().getByRole("option", { name: "Twilight" })).toHaveCount(1);
  await page.getByRole("button", { name: "Delete Twilight" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(themes.first().getByRole("option", { name: "Twilight" })).toHaveCount(0);

  await page.getByLabel("Change with the time of day").uncheck();
  await save(page);
});

test("the Theme dialog keeps its preview and actions in sight on phone and desktop", async ({
  page,
}) => {
  await page.goto("/");
  await logIn(page);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await openSection(page, "Theme");
  await expect(page.getByRole("button", { name: "Create a Theme" })).toBeVisible();

  // Phone: sticky preview above fields, solid background, pinned footer, and focused fields visible.
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole("button", { name: "Create a Theme" }).click();
  const dialog = page.getByRole("dialog", { name: "Create a Theme" });
  const body = dialog.locator(".varanda-dialog-body");
  const footer = dialog.locator(".varanda-dialog-footer");
  const preview = dialog.locator('span[aria-hidden="true"]');
  const previewBar = dialog.locator(".varanda-preview-bar");
  const nameField = dialog.getByLabel("Theme name");

  await expect(preview).toBeVisible();
  await expect(footer.getByRole("button", { name: "Cancel" })).toBeVisible();
  await expect(footer.getByRole("button", { name: "Save Theme" })).toBeVisible();

  const initialMobile = await page.evaluate(() => {
    const dialog = document.querySelector<HTMLElement>(".varanda-dialog");
    const body = document.querySelector<HTMLElement>(".varanda-dialog-body");
    const footer = document.querySelector<HTMLElement>(".varanda-dialog-footer");
    const previewBar = document.querySelector<HTMLElement>(".varanda-preview-bar");
    const name = document.querySelector<HTMLElement>("dialog input[required]");
    return {
      dialog: dialog?.getBoundingClientRect(),
      body: body?.getBoundingClientRect(),
      footer: footer?.getBoundingClientRect(),
      previewBar: previewBar?.getBoundingClientRect(),
      previewBg: previewBar ? getComputedStyle(previewBar).backgroundColor : "",
      name: name?.getBoundingClientRect(),
      overflowX: body ? body.scrollWidth - body.clientWidth : 0,
    };
  });
  expect(initialMobile.previewBar?.bottom ?? 0).toBeLessThanOrEqual(initialMobile.name?.top ?? 0);
  expect(initialMobile.previewBg).not.toBe("rgba(0, 0, 0, 0)");
  expect(initialMobile.previewBg).not.toBe("transparent");
  expect(initialMobile.overflowX).toBeLessThanOrEqual(0);

  // Nothing sticks out on the narrowest phones, in any tab and with any background.
  const tab = (name: string) => dialog.getByRole("tab", { name });
  // Left out: the strip of the preview, which reaches the edges on purpose, and hidden inputs.
  const sticksOut = () =>
    page.evaluate(() =>
      [
        document.documentElement,
        ...document.querySelectorAll(
          ".varanda-dialog, .varanda-dialog-body, .varanda-dialog-footer, .varanda-tabs, .varanda-tabs :not(.sr-only)",
        ),
      ]
        .filter((element) => element.scrollWidth > element.clientWidth && element.clientWidth > 0)
        .map((element) => element.className),
    );
  await page.setViewportSize({ width: 320, height: 568 });
  // The collapsed strip is much shorter than the old 128px preview, leaving room for fields.
  expect((await previewBar.boundingBox())?.height ?? 0).toBeLessThan(80);
  await expect.poll(sticksOut).toEqual([]);
  // Also with the larger text a browser can be set to use for everything.
  const largerText = await page.addStyleTag({
    content: ".varanda-calculated-palette * { font-size: 20px !important; }",
  });
  await expect.poll(sticksOut).toEqual([]);
  await largerText.evaluate((style) => (style as HTMLStyleElement).remove());

  // Phones can expand the full preview (Header, Group, Service, Server) and close it without trapping the form.
  const previewButton = dialog.getByRole("button", { name: "Preview" });
  await expect(preview.getByText("Varanda")).toBeHidden();
  await previewButton.click();
  const hidePreviewButton = dialog.getByRole("button", { name: "Hide preview" });
  await expect(hidePreviewButton).toBeVisible();
  await expect(preview.getByText("Varanda")).toBeVisible();
  await expect(preview.getByText("Media")).toBeVisible();
  await expect(preview.getByText("Online, 12 ms")).toBeVisible();
  await expect(preview.getByText("Server")).toBeVisible();
  await expect(footer.getByRole("button", { name: "Cancel" })).toBeVisible();
  await expect.poll(sticksOut).toEqual([]);
  // The second view is chosen with the keyboard, like any group of options.
  await dialog.getByRole("radio", { name: "Banners" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(dialog.getByRole("radio", { name: "Tiles" })).toBeChecked();
  await expect(preview.getByText("Offline")).toBeVisible();
  await expect.poll(sticksOut).toEqual([]);
  await page.keyboard.press("ArrowLeft");
  await hidePreviewButton.click();
  await expect(preview.getByText("Varanda")).toBeHidden();

  // Escape closes the expanded preview instead of dismissing the dialog.
  await previewButton.click();
  await expect(hidePreviewButton).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(previewButton).toBeFocused();
  await expect(preview.getByText("Varanda")).toBeHidden();
  await expect(dialog).toBeVisible();

  // Tapping a part in the expanded preview closes it and jumps to that Surface.
  await previewButton.click();
  await preview.getByText("Server").click();
  await expect(previewButton).toBeVisible();
  await expect(dialog.getByRole("radio", { name: "Servers" })).toBeChecked();

  await tab("Palette").click();
  await tab("Background").click();
  for (const kind of ["Plain color", "Gradient", "Image", "Cobogó wall"]) {
    await dialog.getByRole("radio", { name: kind }).check();
    await expect.poll(sticksOut).toEqual([]);
  }
  await tab("Surfaces").click();
  await expect.poll(sticksOut).toEqual([]);
  await page.setViewportSize({ width: 375, height: 812 });

  // The fields of a Surface are longer than the screen.
  await dialog.getByRole("radio", { name: "Services" }).check();
  await body.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  const scrolledMobile = await page.evaluate(() => ({
    scrollTop: document.querySelector<HTMLElement>(".varanda-dialog-body")?.scrollTop ?? 0,
    previewBar: document
      .querySelector<HTMLElement>(".varanda-preview-bar")
      ?.getBoundingClientRect(),
    footer: document.querySelector<HTMLElement>(".varanda-dialog-footer")?.getBoundingClientRect(),
  }));
  expect(scrolledMobile.scrollTop).toBeGreaterThan(100);
  expect(
    Math.abs((scrolledMobile.previewBar?.top ?? 0) - (initialMobile.previewBar?.top ?? 0)),
  ).toBeLessThanOrEqual(1);
  expect(
    Math.abs((scrolledMobile.footer?.top ?? 0) - (initialMobile.footer?.top ?? 0)),
  ).toBeLessThanOrEqual(1);

  const services = dialog.getByRole("group", { name: "Services look" });
  // Focusing fields from bottom to top and top to bottom never hides them behind the preview or footer.
  const expectInSight = async (field: Locator) => {
    await field.focus();
    const box = await field.boundingBox();
    const barBox = await previewBar.boundingBox();
    const footerBox = await footer.boundingBox();
    expect(box?.y ?? 0).toBeGreaterThanOrEqual((barBox?.y ?? 0) + (barBox?.height ?? 0) - 1);
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual((footerBox?.y ?? 0) + 1);
  };
  await expectInSight(services.getByLabel(/^Border:/));
  await expectInSight(services.getByLabel(/Opacity/));

  // A changed Surface says so without moving the names, also on the narrowest phones.
  await page.setViewportSize({ width: 320, height: 640 });
  const services320 = dialog.locator("label", { hasText: "Services" });
  const boxBefore = await services320.boundingBox();
  await services.getByLabel(/^Border:/).fill("2");
  await expect(dialog.getByRole("radio", { name: "Services (changed)" })).toBeChecked();
  // The mark is still seen in high contrast, which replaces the colors of the Theme.
  await page.emulateMedia({ forcedColors: "active" });
  const [option, mark] = await dialog
    .locator(".varanda-choice-option", { hasText: "Services (changed)" })
    .evaluate((element) =>
      [element, element.querySelector(".varanda-choice-mark")].map(
        (part) => part && getComputedStyle(part).backgroundColor,
      ),
    );
  expect(mark).toBeTruthy();
  expect(mark).not.toBe(option);
  await page.emulateMedia({ forcedColors: null });
  expect((await services320.boundingBox())?.width).toBe(boxBefore?.width);
  await expect.poll(sticksOut).toEqual([]);
  await services.getByRole("button", { name: "Back to the default" }).click();
  await expect(dialog.getByRole("radio", { name: "Services", exact: true })).toBeChecked();
  await page.setViewportSize({ width: 375, height: 812 });
  await tab("Background").click();
  await expectInSight(dialog.getByLabel(/^Background blur/));
  await expectInSight(dialog.getByRole("radio", { name: "Cobogó wall" }));
  await tab("Palette").click();
  await expectInSight(colorText(dialog, "Accent color"));
  await expectInSight(nameField);

  // Save leads to the missing name from another tab, and the arrow keys move between tabs.
  await tab("Surfaces").click();
  await footer.getByRole("button", { name: "Save Theme" }).click();
  await expect(nameField).toBeFocused();
  await tab("Palette").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(tab("Surfaces")).toBeFocused();
  await expect(dialog.getByRole("tabpanel", { name: "Surfaces" })).toBeVisible();
  await footer.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);

  // Desktop: detailed preview beside the fields, stays visible while scrolling, footer pinned.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Create a Theme" }).click();
  await expect(dialog.getByRole("button", { name: "Preview" })).toBeHidden();
  await expect(preview.getByText("Media")).toBeVisible();
  await expect(preview.getByText("Online, 12 ms")).toBeVisible();
  await expect(preview.getByText("Edit")).toBeVisible();
  await expect(preview.getByText("Open")).toBeVisible();

  const nameDesktop = await nameField.boundingBox();
  const previewDesktop = await preview.boundingBox();
  expect(previewDesktop?.x ?? 0).toBeGreaterThan((nameDesktop?.x ?? 0) + (nameDesktop?.width ?? 0));
  expect(previewDesktop?.width ?? 0).toBeGreaterThan(nameDesktop?.width ?? 0);
  expect((await dialog.boundingBox())?.width).toBe(1152);

  // The tabs stay in place when they change what is below them.
  const tabsBefore = await tab("Surfaces").boundingBox();
  await tab("Surfaces").click();
  expect(await tab("Surfaces").boundingBox()).toEqual(tabsBefore);

  // A click on a part of the preview leads to its fields, and marks both.
  const part = (name: string) => preview.locator(`[data-surface="${name}"]:visible`);
  await preview.getByText("Media").click();
  await expect(dialog.getByRole("radio", { name: "Groups" })).toBeChecked();
  await expect(part("group")).toHaveAttribute("data-selected", "true");
  await preview.getByText("Online, 12 ms").click();
  await expect(dialog.getByRole("radio", { name: "Services" })).toBeFocused();
  await expect(part("service")).toHaveAttribute("data-selected", "true");
  await expect(part("group")).not.toHaveAttribute("data-selected");
  const footerDesktopBefore = await footer.boundingBox();
  const previewDesktopBefore = await preview.boundingBox();
  await body.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  const scrollTopDesktop = await body.evaluate((element) => element.scrollTop);
  expect(scrollTopDesktop).toBeGreaterThan(100);
  const previewDesktopAfter = await preview.boundingBox();
  const footerDesktopAfter = await footer.boundingBox();
  expect(
    Math.abs((previewDesktopAfter?.y ?? 0) - (previewDesktopBefore?.y ?? 0)),
  ).toBeLessThanOrEqual(1);
  expect(
    Math.abs((footerDesktopAfter?.y ?? 0) - (footerDesktopBefore?.y ?? 0)),
  ).toBeLessThanOrEqual(1);
  await footer.getByRole("button", { name: "Cancel" }).click();

  // Other dialogs do not get the body/footer wrapper and stay unchanged.
  await openSection(page, "Custom code");
  await page.getByRole("button", { name: "Add CSS" }).click();
  const codeDialog = page.getByRole("dialog", { name: "CSS" });
  await expect(codeDialog).toBeVisible();
  await expect(codeDialog.locator(".varanda-dialog-footer")).toHaveCount(0);
  await codeDialog.getByRole("button", { name: "Apply" }).click();
});

test("custom CSS wins without !important, on the whole page or on one part", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Log in" })).toBeVisible();
  await page.addStyleTag({
    content: `
      :root { --varanda-panel: rgb(1, 2, 3); }
      .varanda-brand { --varanda-ink: rgb(4, 5, 6); }
      .varanda-brand-name { color: var(--varanda-ink); }
      [data-screen="login"] button { border-radius: 0; }
    `,
  });
  await expect(page.locator(".varanda-panel")).toHaveCSS("background-color", "rgb(1, 2, 3)");
  await expect(page.locator(".varanda-brand-name")).toHaveCSS("color", "rgb(4, 5, 6)");
  await expect(page.getByRole("button", { name: "Log in" })).toHaveCSS("border-radius", "0px");
});

test("the cobogó patterns scroll in a box of their own, with the chosen one in sight", async ({
  page,
}) => {
  await page.goto("/");
  await logIn(page);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await openSection(page, "Theme");
  await page.getByRole("button", { name: "Create a Theme" }).click();
  const dialog = page.getByRole("dialog", { name: "Create a Theme" });
  await dialog.getByRole("tab", { name: "Background" }).click();
  const patterns = dialog.getByRole("group", { name: "Pattern" }).locator(".varanda-choice");
  const option = (name: string) => patterns.locator("label", { hasText: name });

  // Ends wide, because on a phone the dialog itself also scrolls.
  for (const width of [375, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    // Two whole rows and the beginning of the third.
    await expect
      .poll(() =>
        patterns.evaluate((box) => {
          const bottom = box.getBoundingClientRect().top + box.clientHeight;
          const rows = [...box.querySelectorAll("label")].map((label) =>
            label.getBoundingClientRect(),
          );
          const whole = rows.filter((row) => row.bottom <= bottom);
          const cut = rows.filter((row) => row.top < bottom && row.bottom > bottom);
          const count = (some: DOMRect[]) => new Set(some.map(({ top }) => Math.round(top))).size;
          return [count(whole), count(cut)];
        }),
      )
      .toEqual([2, 1]);
  }

  await option("California").click();
  await dialog.getByRole("tab", { name: "Palette" }).click();
  await dialog.getByRole("tab", { name: "Background" }).click();
  await expect(option("California")).toBeInViewport({ ratio: 1 });
  await dialog.getByRole("button", { name: "Undo" }).click();
  await expect(option("Flower")).toBeInViewport({ ratio: 1 });
});

test("a changed Theme is not lost without asking", async ({ page }) => {
  await page.goto("/");
  await logIn(page);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await openSection(page, "Theme");
  const create = page.getByRole("button", { name: "Create a Theme" });
  const dialog = page.getByRole("dialog", { name: "Create a Theme" });
  const question = page.getByRole("dialog", { name: "Discard the changes to this Theme?" });
  const name = dialog.getByLabel("Theme name");

  await create.click();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(create).toBeFocused();

  await create.click();
  await name.fill("Never saved");
  // Repeated, because browsers give in to a second Escape when only the dialog refuses it.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    await page.keyboard.press("Escape");
    await expect(question).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(question).toBeHidden();
    await expect(name).toHaveValue("Never saved");
    await expect(name).toBeFocused();
  }

  const closing = page.waitForEvent("dialog");
  await page.close({ runBeforeUnload: true });
  const warning = await closing;
  expect(warning.type()).toBe("beforeunload");
  await warning.dismiss();

  await page.goBack();
  const leaving = page.getByRole("dialog", { name: "Leave without saving the changes?" });
  await expect(leaving).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(leaving).toBeHidden();
  await expect(name).toHaveValue("Never saved");

  await dialog.getByRole("button", { name: "Cancel" }).click();
  await question.getByRole("button", { name: "Discard" }).click();
  await expect(dialog).toBeHidden();
  await expect(create).toBeFocused();
});

test("a duplicated Theme keeps the image after the original is deleted", async ({ page }) => {
  await page.goto("/");
  await logIn(page);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await openSection(page, "Theme");
  const dialog = page.getByRole("dialog", { name: "Create a Theme" });
  const saveTheme = dialog.getByRole("button", { name: "Save Theme" });
  const remove = async (name: string) => {
    await page.getByRole("button", { name: `Delete ${name}`, exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByRole("radio", { name, exact: true })).toHaveCount(0);
  };

  await page.getByRole("button", { name: "Create a Theme" }).click();
  await dialog.getByLabel("Theme name").fill("Tiles");
  await dialog.getByRole("tab", { name: "Background" }).click();
  await dialog.getByRole("radio", { name: "Image" }).check();
  await dialog
    .getByLabel("Image file")
    .setInputFiles({ name: "tiles.svg", mimeType: "image/svg+xml", buffer: wallpaper });
  await saveTheme.click();
  await expect(dialog).toBeHidden();

  await page.getByRole("button", { name: "Duplicate Tiles" }).click();
  await expect(dialog.getByLabel("Theme name")).toHaveValue("Tiles copy");
  const uploaded = page.waitForRequest("**/api/themes");
  await saveTheme.click();
  const { background } = (await uploaded).postDataJSON();
  await expect(dialog).toBeHidden();

  await remove("Tiles");
  expect((await page.request.get(`/api/images/${background.imageId}`)).status()).toBe(200);
  await remove("Tiles copy");
  expect((await page.request.get(`/api/images/${background.imageId}`)).status()).toBe(404);
});

test("a new Theme is saved and used at once, leaving other changes unsaved", async ({ page }) => {
  const document = page.locator("html");
  await page.goto("/");
  await logIn(page);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  const name = page.getByLabel("Installation name");
  const savedName = await name.inputValue();
  await name.fill("Not saved yet");
  await openSection(page, "Theme");

  // On a phone, the three actions of the dialog stay within the screen.
  await page.setViewportSize({ width: 320, height: 700 });
  await page.getByRole("button", { name: "Create a Theme" }).click();
  const dialog = page.getByRole("dialog", { name: "Create a Theme" });
  await dialog.getByLabel("Theme name").fill("At once");
  for (const name of ["Cancel", "Save & use now", "Save Theme"]) {
    await expect(dialog.getByRole("button", { name })).toBeInViewport({ ratio: 1 });
  }
  await dialog.getByRole("button", { name: "Save & use now" }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Create a Theme" })).toBeFocused();
  await expect(page.getByRole("radio", { name: "At once" })).toBeChecked();
  await expect(document).toHaveAttribute("data-theme", /^[0-9a-f-]{36}$/);
  await expect(name).toHaveValue("Not saved yet");
  await expect(page.getByText("Unsaved changes")).toBeVisible();

  await page.getByRole("button", { name: "Discard" }).click();
  await expect(name).toHaveValue(savedName);
  await expect(page.getByRole("radio", { name: "At once" })).toBeChecked();
  await page.getByRole("radio", { name: "Morning" }).check();
  await save(page);
  await page.getByRole("button", { name: "Delete At once" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("radio", { name: "At once" })).toHaveCount(0);
});

test("a Theme leaves in a file with its image, and comes back as another one", async ({ page }) => {
  await page.goto("/settings/themes");
  await logIn(page);
  const dialog = page.getByRole("dialog", { name: "Create a Theme" });
  await page.getByRole("button", { name: "Create a Theme" }).click();
  await dialog.getByLabel("Theme name").fill("Shared");
  await dialog.getByRole("tab", { name: "Background" }).click();
  await dialog.getByRole("radio", { name: "Image" }).check();
  await dialog
    .getByLabel("Image file")
    .setInputFiles({ name: "sea.svg", mimeType: "image/svg+xml", buffer: wallpaper });
  await dialog.getByRole("button", { name: "Save Theme" }).click();
  await expect(dialog).toBeHidden();
  const cards = page.getByRole("radio", { name: "Shared", exact: true });
  const inUse = page.getByRole("group", { name: "Choose a theme" }).getByRole("radio", {
    checked: true,
  });
  const before = await inUse.locator("..").textContent();

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export Shared" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("varanda-theme-shared.json");
  const file = await text(await download.createReadStream());

  const remove = async () => {
    await page.getByRole("button", { name: "Delete Shared" }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  };
  await remove();
  await expect(cards).toHaveCount(0);

  const choose = async (content: string) => {
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Import a Theme" }).click();
    const buffer = Buffer.from(content);
    await (await chooser).setFiles({ name: "theme.json", mimeType: "application/json", buffer });
  };
  await choose('{ "notes": [] }');
  await expect(page.getByRole("alert")).toContainText("not a complete Varanda Theme");
  await expect(cards).toHaveCount(0);

  const imported = page.waitForResponse("**/api/themes/import");
  await choose(file);
  await expect(page.getByRole("status")).toHaveText("Shared was added.");
  await expect(cards).toHaveCount(1);
  await expect(inUse.locator("..")).toHaveText(before ?? "");
  const { imageId } = (await (await imported).json()).themes.at(-1).background;
  const image = await page.request.get(`/api/images/${imageId}`);
  expect(await image.body()).toEqual(wallpaper);

  await choose(file);
  await expect(cards).toHaveCount(2);
  await remove();
  await expect(cards).toHaveCount(1);
  await remove();
  await expect(cards).toHaveCount(0);
});
