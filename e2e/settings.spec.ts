import { expect, test } from "@playwright/test";
import { password } from "./administrator.ts";

test("the Administrator changes the time between Checks", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("link", { name: "Settings" }).click();

  await page.getByLabel("Seconds between Checks").fill("30");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toHaveText("Settings saved.");

  await page.reload();
  await expect(page.getByLabel("Seconds between Checks")).toHaveValue("30");
});
