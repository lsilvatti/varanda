import { expect, test } from "@playwright/test";
import { password } from "./administrator.ts";

test("the Administrator changes the settings", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();

  // Only the content scrolls, so the top with the Save button never covers any of it.
  const hiddenHeight = () =>
    page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  expect(await hiddenHeight()).toBe(0);
  await page.getByLabel("Change with the time of day").check();
  expect(await hiddenHeight()).toBe(0);
  await page.getByLabel("Change with the time of day").uncheck();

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
  await page.getByLabel("Language").selectOption("Português");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Salvo");

  // A browser that never saw this installation before.
  await page.context().clearCookies();
  await page.evaluate(() => localStorage.clear());
  await page.goto("/settings");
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
