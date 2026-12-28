import { expect, test } from "@playwright/test";
import { password } from "./administrator.ts";

test("the Administrator changes the settings", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();

  await page.getByLabel("Seconds between Checks").fill("30");
  await page.getByLabel("Web search").selectOption("DuckDuckGo");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Settings saved.");

  await page.reload();
  await expect(page.getByLabel("Seconds between Checks")).toHaveValue("30");

  await page.getByRole("link", { name: "Back to the page" }).click();
  await page.getByRole("searchbox").fill("nothing has this name");
  await expect(page.getByRole("link", { name: /^Search the web/ })).toHaveAttribute(
    "href",
    "https://duckduckgo.com/?q=nothing+has+this+name",
  );
});
