import { expect } from "@playwright/test";
import { password } from "./administrator.ts";
import { test } from "./test.ts";

const picture = (color: string) => ({
  name: `${color}.svg`,
  mimeType: "image/svg+xml",
  buffer: Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><circle cx="4" cy="4" r="4" fill="${color}"/></svg>`,
  ),
});

test("the Administrator gives the installation its own name, logo and favicon", async ({
  page,
}) => {
  const icon = page.locator('link[rel="icon"]');
  const logo = page.locator("img.varanda-brand-icon");
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();

  const name = page.getByLabel("Installation name");
  const save = page.getByRole("button", { name: "Save", exact: true });
  await name.fill("   ");
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await expect(name).toHaveAccessibleDescription("Write more than spaces.");
  await save.click();
  await expect(name).toBeFocused();
  await expect(page.getByRole("status")).toHaveCount(0);

  await page.getByLabel("Installation name").fill("Beach house");
  // Logo and Favicon share the same picker layout and stay aligned, even on a 320px screen.
  const identity = page.getByRole("region", { name: "General" });
  const logoField = identity.locator(".varanda-field", { hasText: "Logo (optional)" });
  const faviconField = identity.locator(".varanda-field", { hasText: "Favicon (optional)" });
  const logoButton = logoField.getByRole("button", { name: "Choose image" });
  const faviconButton = faviconField.getByRole("button", { name: "Choose image" });
  await expect(logoButton).toBeVisible();
  await expect(faviconButton).toBeVisible();

  await page.setViewportSize({ width: 320, height: 800 });
  const logoBox = await logoButton.boundingBox();
  const faviconBox = await faviconButton.boundingBox();
  expect(Math.abs((logoBox?.x ?? 0) - (faviconBox?.x ?? 0))).toBeLessThanOrEqual(1);

  await page.getByLabel("Logo (optional)", { exact: true }).setInputFiles({
    ...picture("teal"),
    name: "very-long-homelab-logo-filename-for-narrow-screen.svg",
  });
  await expect(logoField.getByRole("button", { name: "Replace image" })).toBeVisible();
  await expect(
    identity.getByText("very-long-homelab-logo-filename-for-narrow-screen.svg"),
  ).toBeVisible();
  const overflowX = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflowX).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1280, height: 720 });

  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(page).toHaveTitle("Settings — Beach house");
  // Without a favicon of its own, the tab shows the logo.
  const logoUrl = (await logo.getAttribute("src")) ?? "";
  await expect(icon).toHaveAttribute("href", logoUrl);
  await expect(faviconField.locator("img")).toHaveAttribute("src", logoUrl);

  await page.getByLabel("Favicon (optional)", { exact: true }).setInputFiles(picture("coral"));
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(icon).not.toHaveAttribute("href", logoUrl);

  await page.context().clearCookies();
  await page.evaluate(() => localStorage.clear());
  await page.goto("/");
  await expect(page.getByLabel("Password")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Beach house" })).toBeVisible();
  await expect(logo).toHaveJSProperty("naturalWidth", 9);
  await expect(logo).toHaveAttribute("src", logoUrl);

  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Installation name").fill("Varanda");
  await page.getByRole("button", { name: "Remove Logo" }).click();
  await page.getByRole("button", { name: "Remove Favicon" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(icon).toHaveAttribute("href", "/icon.svg");
  await expect(logo).toHaveCount(0);
});
