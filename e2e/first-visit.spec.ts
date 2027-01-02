import { readFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { serverLogPath } from "../playwright.config.ts";
import { logInOnly, password, unlockEditing } from "./administrator.ts";
import { openSection } from "./settings.ts";
import { test } from "./test.ts";

test.describe("in a Portuguese browser", () => {
  test.use({ locale: "pt-BR" });

  test("the page is shown in Portuguese", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Configurar a Varanda" })).toBeVisible();
  });
});

test("the Administrator sets Varanda up, ends the login and logs back in", async ({ page }) => {
  const setupCode = /Setup Code: ([\w-]+)/.exec(readFileSync(serverLogPath, "utf8"))?.[1] ?? "";
  const emptyPage = page.getByText("This page is empty");

  await page.goto("/");
  await page.getByLabel("Setup Code").fill(setupCode);
  await page.getByLabel("Create a password").fill(password);
  await page.getByRole("button", { name: "Create password" }).click();
  await expect(emptyPage).toBeVisible();

  await unlockEditing(page);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await openSection(page, "Access and editing");
  await page.getByRole("button", { name: "End the login in this browser" }).click();
  await logInOnly(page);
  // The address stayed, and the Settings ask for the password once more.
  await expect(page.getByLabel("Editing password")).toBeVisible();
  await page.goto("/");
  await expect(emptyPage).toBeVisible();

  await page.reload();
  await expect(emptyPage).toBeVisible();
});
