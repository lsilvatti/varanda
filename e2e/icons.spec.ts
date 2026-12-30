import { expect } from "@playwright/test";
import { password } from "./administrator.ts";
import { colorText } from "./colors.ts";
import { serveIcons, test } from "./test.ts";

const white = "#ffffff";
const black = "#000000";

test("a Service shows an icon in place of its letter", async ({ page }) => {
  await serveIcons(page, { vault: [white, black], "vault-web": ["#336699"] });
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Edit page" }).click();
  await page.getByRole("button", { name: "Add Block" }).click();
  await page.getByRole("button", { name: "Group", exact: true }).click();
  await page.keyboard.type("Icons");
  await page.getByRole("button", { name: "Add Service to Icons" }).click();

  const panel = page.locator(".varanda-editor-panel");
  const icon = page.getByRole("region", { name: "Icons" }).locator(".varanda-service-icon");
  const image = icon.locator("img");
  const drawn = async () =>
    (await page.request.get((await image.getAttribute("src")) ?? "")).text();
  await page.keyboard.type("Vault");
  await panel.getByLabel("Link").fill("http://localhost:3100/api/health");

  // The one with its name, in the version for what is behind it.
  await expect(image).toBeVisible();
  await expect(icon).not.toHaveAttribute("data-has-background");
  await expect.poll(drawn).toContain(black);
  await panel.getByText("Look", { exact: true }).click();
  await panel.getByRole("radio", { name: "Other" }).check();
  await colorText(panel, "Chosen color").fill("#101010");
  await expect.poll(drawn).toContain(white);
  await panel.getByText("Look", { exact: true }).click();

  // Once removed it does not return by itself, but it is offered.
  await panel.getByText("Icon", { exact: true }).click();
  await panel.getByRole("button", { name: "Use the first letter" }).click();
  await expect(icon).toHaveText("V");
  await panel.getByRole("button", { name: "Use the Vault icon" }).click();
  await expect(image).toBeVisible();

  await panel.getByRole("searchbox", { name: "Search the collection" }).fill("web");
  await panel.getByRole("button", { name: "Vault Web" }).click();
  await expect.poll(drawn).toContain("#336699");
  await panel.getByLabel("Colored square behind the icon").check();
  await expect(icon).toHaveAttribute("data-has-background");

  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("searchbox")).toBeVisible();
  await page.reload();
  await expect(image).toBeVisible();
  expect(await drawn()).toContain("#336699");
});
