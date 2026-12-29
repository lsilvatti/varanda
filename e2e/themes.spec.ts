import { expect, type Page } from "@playwright/test";
import { password } from "./administrator.ts";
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

test("the Administrator chooses and creates Themes", async ({ page }) => {
  const document = page.locator("html");
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();

  await page
    .getByRole("group", { name: "Choose a theme" })
    .getByRole("radio", { name: "Night" })
    .check();
  await save(page);
  await expect(document).toHaveAttribute("data-theme", "night");

  await page.getByRole("button", { name: "Create a Theme" }).click();
  await page.getByLabel("Theme name").fill("Ocean");
  await page.getByLabel("Color mode").selectOption("Dark");
  await page.getByLabel("Primary color").fill("#00aaff");
  await page.getByLabel("Background", { exact: true }).selectOption("Image");
  await page
    .getByLabel("Image file")
    .setInputFiles({ name: "sea.svg", mimeType: "image/svg+xml", buffer: wallpaper });
  await page.getByLabel("Background blur").fill("12");
  await page.getByRole("button", { name: "Save Theme" }).click();
  await page.getByRole("radio", { name: "Ocean" }).check();
  await save(page);
  await expect(document).toHaveAttribute("data-theme", /^[0-9a-f-]{36}$/);
  await expect(document).toHaveCSS("--varanda-primary", "#00aaff");
  await expect(document).toHaveCSS("--varanda-wallpaper", /\/api\/images\//);

  // The login screen looks the same, although nobody is logged in.
  await page.context().clearCookies();
  await page.evaluate(() => localStorage.clear());
  await page.goto("/");
  await expect(page.getByLabel("Password")).toBeVisible();
  await expect(document).toHaveCSS("--varanda-primary", "#00aaff");

  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("radio", { name: "Morning" }).check();
  await save(page);
  await expect(document).toHaveAttribute("data-scheme", "light");
  await page.getByRole("button", { name: "Delete Ocean" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("radio", { name: "Ocean" })).toHaveCount(0);
});

test("the Theme changes at the times the Administrator sets", async ({ page }) => {
  const document = page.locator("html");
  await page.clock.setFixedTime("2030-01-01T12:30:00Z");
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Change with the time of day").check();
  await save(page);
  await expect(document).toHaveAttribute("data-theme", "afternoon-light");

  const times = page.getByLabel("Starts at");
  const themes = page.locator("[data-place]").getByLabel("Theme");
  await page.getByRole("button", { name: "Add a change" }).click();
  await expect(times.last()).toHaveValue("21:00");
  await expect(times.last()).toBeFocused();
  await expect(page.getByRole("button", { name: "Add a change" })).toHaveCount(0);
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
  await page.getByLabel("Change with the time of day").uncheck();
  await save(page);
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
