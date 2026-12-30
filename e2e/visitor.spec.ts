import { expect } from "@playwright/test";
import { password } from "./administrator.ts";
import { openSection } from "./settings.ts";
import { test } from "./test.ts";

test("on an Open Network the Page opens without login, but only to look", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("link", { name: "Plex" })).toBeVisible();
  const settings = await (await page.request.get("/api/settings")).json();
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/");
  await expect(visitor.getByLabel("Password")).toBeVisible();

  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await openSection(page, "Access without login");
  await page.getByLabel("New network").fill("192.168.1.300");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Not a network: 192.168.1.300.")).toBeVisible();
  await expect(page.getByLabel("New network")).toBeFocused();
  await page.getByLabel("New network").fill("");
  await page.getByRole("button", { name: /^Allow / }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("From here the page opens without login.")).toBeVisible();

  await visitor.goto("/");
  await expect(visitor.getByRole("link", { name: "Plex" })).toBeVisible();
  await expect(visitor.getByRole("button", { name: "Menu" })).toBeHidden();

  // Logs in from there, and becomes a Visitor again after logging out, even with changes unsaved.
  await visitor.getByRole("link", { name: "Log in" }).click();
  await expect(visitor.getByRole("link", { name: "Back to the page" })).toBeVisible();
  await visitor.getByLabel("Password").fill(password);
  await visitor.getByRole("button", { name: "Log in" }).click();
  await visitor.getByRole("button", { name: "Menu" }).click();
  await visitor.getByRole("link", { name: "Settings" }).click();
  await visitor.getByLabel("Installation name").fill("Not saved");
  await visitor.getByRole("button", { name: "Menu" }).click();
  await visitor.getByRole("button", { name: "Log out" }).click();
  await visitor.getByRole("dialog").getByRole("button", { name: "Leave" }).click();
  await expect(visitor.getByRole("link", { name: "Log in" })).toBeVisible();
  await expect(visitor).toHaveURL("/");

  await page.request.put("/api/settings", { data: settings });
  await visitor.reload();
  await expect(visitor.getByLabel("Password")).toBeVisible();
  await visitor.context().close();
});
