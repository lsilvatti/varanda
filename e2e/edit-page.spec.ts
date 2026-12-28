import { expect, test } from "@playwright/test";
import { password } from "./administrator.ts";

test("the Administrator builds the page and opens Services from it", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL("/login");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL("/");

  await page.getByRole("button", { name: "Add the first Group" }).click();
  await expect(page.getByLabel("Group name")).toBeFocused();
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

  await page.getByRole("button", { name: "Done" }).click();
  await page.reload();
  // Network has no Services, so only the editor shows it.
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Media"]);
  await expect(page.getByRole("listitem").getByRole("link")).toHaveText(["Jellyfin", "Plex"]);
  await expect(page.getByRole("listitem").getByText(/^Online/)).toHaveCount(2);

  await page.getByRole("link", { name: "Plex" }).click();
  await expect(page).toHaveURL("/api/health?Plex");

  await page.goBack();
  await page.getByRole("searchbox").fill("jelly");
  await expect(page.getByRole("listitem").getByRole("link")).toHaveText(["Jellyfin"]);
  await page.getByRole("searchbox").press("Enter");
  await expect(page).toHaveURL("/api/health?Jellyfin");
});

test("Services open in a new tab when the Administrator prefers it", async ({ page }) => {
  await page.goto("/settings");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByLabel("Open Services in a new tab").check();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await page.getByRole("link", { name: "Back to the page" }).click();

  const fromLink = page.waitForEvent("popup");
  await page.getByRole("link", { name: "Plex" }).click();
  await expect(await fromLink).toHaveURL("/api/health?Plex");

  await page.getByRole("searchbox").fill("jelly");
  const fromSearch = page.waitForEvent("popup");
  await page.getByRole("searchbox").press("Enter");
  await expect(await fromSearch).toHaveURL("/api/health?Jellyfin");
  await expect(page).toHaveURL("/");
});
