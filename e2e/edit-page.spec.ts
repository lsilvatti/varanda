import { expect, test } from "@playwright/test";
import { password } from "./administrator.ts";

test("the Administrator builds the page and visits a Service", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL("/login");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL("/");

  await page.getByRole("button", { name: "Edit page" }).click();
  for (const name of ["Media", "Network"]) {
    await page.getByLabel("Group name").last().fill(name);
    await page.getByRole("button", { name: "Add Group" }).click();
    await expect(page.getByRole("region", { name })).toBeVisible();
  }

  const newMediaService = page.getByRole("group", { name: "Add a Service to Media" });
  for (const name of ["Plex", "Jellyfin"]) {
    await newMediaService.getByLabel("Name").fill(name);
    await newMediaService.getByLabel("Link").fill(`http://localhost:3100/api/health?${name}`);
    await newMediaService.getByRole("button", { name: "Add Service" }).click();
    await expect(page.getByRole("group", { name, exact: true })).toBeVisible();
  }

  await page.getByRole("button", { name: "Move Jellyfin up" }).click();
  await expect(page.getByRole("button", { name: "Move Jellyfin up" })).toBeDisabled();
  await page.getByRole("button", { name: "Move Network up" }).click();
  await expect(page.getByRole("button", { name: "Move Network up" })).toBeDisabled();

  await page.getByRole("button", { name: "Stop editing" }).click();
  await page.reload();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Network", "Media"]);
  await expect(page.getByRole("listitem").getByRole("link")).toHaveText(["Jellyfin", "Plex"]);
  await expect(page.getByRole("listitem").getByText(/^Online/)).toHaveCount(2);

  await page.getByRole("link", { name: "Plex" }).click();
  await expect(page).toHaveURL("/api/health?Plex");
});
