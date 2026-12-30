import { text } from "node:stream/consumers";
import { expect } from "@playwright/test";
import { password } from "./administrator.ts";
import { openSection } from "./settings.ts";
import { test } from "./test.ts";

test("an Export brings everything back, and may leave the networks as they are", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await openSection(page, "Export and Import");
  const choose = async (name: string, content: string) => {
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Import", exact: true }).click();
    const buffer = Buffer.from(content);
    await (await chooser).setFiles({ name, mimeType: "application/json", buffer });
  };

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^varanda-\d{4}-\d\d-\d\d\.json$/);
  const original = await text(await download.createReadStream());

  await choose("notes.json", '{ "notes": [] }');
  await expect(page.getByRole("alert")).toContainText("not a complete Varanda export");

  const file = JSON.parse(original);
  file.appearance.identity.name = "Imported";
  file.settings.openNetworks = ["127.0.0.0/8"];
  await choose("other.json", JSON.stringify(file));
  const dialog = page.getByRole("dialog", { name: "Replace everything with this file?" });
  await expect(dialog.getByText("Networks without login: 127.0.0.0/8")).toBeVisible();
  await dialog.getByRole("checkbox", { name: "Use the networks in the file" }).uncheck();
  await dialog.getByRole("button", { name: "Replace everything" }).click();

  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: "Imported" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Plex" })).toBeVisible();
  await page.goto("/settings/access");
  await expect(page.getByLabel("New network")).toBeVisible();
  await expect(page.getByRole("list", { name: "Networks without login" })).toHaveCount(0);

  // Nothing leaves while something is not saved, because the file would not have it.
  await openSection(page, "Name and logo");
  await page.getByLabel("Installation name").fill("Not saved");
  await openSection(page, "Export and Import");
  await expect(page.getByRole("button", { name: "Export", exact: true })).toBeDisabled();
  await page.reload();

  await choose("original.json", original);
  await dialog.getByRole("button", { name: "Replace everything" }).click();
  await expect(page.getByRole("heading", { name: "Varanda" })).toBeVisible();
});
