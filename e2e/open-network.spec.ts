import { expect } from "@playwright/test";
import { editingHeaders, logIn, unlockEditing } from "./administrator.ts";
import { openSection } from "./settings.ts";
import { test } from "./test.ts";

test("an Open Network spares the login and never the Editing Password, until it is closed", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await logIn(page);
  await expect(page.getByRole("link", { name: "Plex" })).toBeVisible();
  const settings = await (await page.request.get("/api/settings")).json();
  const other = await (await browser.newContext()).newPage();
  await other.goto("/");
  await expect(other.getByLabel("Password")).toBeVisible();

  const menu = page.getByRole("button", { name: "Menu" });
  await menu.click();
  await page.getByRole("link", { name: "Settings" }).click();
  await openSection(page, "Access and editing");
  await page.getByLabel("New network").fill("192.168.1.300");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Not a network: 192.168.1.300.")).toBeVisible();
  await expect(page.getByLabel("New network")).toBeFocused();
  await page.getByLabel("New network").fill("");
  await page.getByRole("button", { name: /^Allow / }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("From here Varanda opens without login.")).toBeVisible();
  await expect(page.getByRole("button", { name: "End the login in this browser" })).toHaveCount(0);

  await other.goto("/login");
  await expect(other).toHaveURL("/");
  await expect(other.getByRole("link", { name: "Plex" })).toBeVisible();
  await expect(other.getByRole("button", { name: "Menu" })).toHaveCount(0);
  await other.goto("/settings");
  await expect(other.getByLabel("Editing password")).toBeVisible();
  await expect(other.getByLabel("Installation name")).toHaveCount(0);
  await other.goto("/");
  await unlockEditing(other);
  await other.getByRole("button", { name: "Menu" }).click();
  await other.getByRole("link", { name: "Settings" }).click();
  await other.getByLabel("Installation name").fill("Changed without login");
  await other.getByRole("button", { name: "Save", exact: true }).click();
  await expect(other.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
  await other.getByLabel("Installation name").fill("Varanda");
  await other.getByRole("button", { name: "Save", exact: true }).click();
  await expect(other.getByRole("button", { name: "Save", exact: true })).toBeDisabled();

  await page.request.put("/api/settings", { headers: await editingHeaders(page), data: settings });
  await other.reload();
  await expect(other.getByLabel("Password")).toBeVisible();
  await other.context().close();
});
