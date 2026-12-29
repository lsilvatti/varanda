import { readFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { serverLogPath } from "../playwright.config.ts";
import { password } from "./administrator.ts";
import { test } from "./test.ts";

test.describe("in a Portuguese browser", () => {
  test.use({ locale: "pt-BR" });

  test("the page is shown in Portuguese", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Configurar a Varanda" })).toBeVisible();
  });
});

test("the Administrator sets Varanda up, logs out and logs back in", async ({ page }) => {
  const setupCode = /Setup Code: ([\w-]+)/.exec(readFileSync(serverLogPath, "utf8"))?.[1] ?? "";
  const emptyPage = page.getByText("There are no Services on this page yet");

  await page.goto("/");
  await page.getByLabel("Setup Code").fill(setupCode);
  await page.getByLabel("Create a password").fill(password);
  await page.getByRole("button", { name: "Create password" }).click();
  await expect(emptyPage).toBeVisible();

  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(emptyPage).toBeVisible();

  await page.reload();
  await expect(emptyPage).toBeVisible();
});
