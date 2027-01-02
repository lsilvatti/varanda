import { expect } from "@playwright/test";
import { editingHeaders, logIn } from "./administrator.ts";
import { openSection } from "./settings.ts";
import { serveWeather, test } from "./test.ts";

test("the Header shows the weather of a city, in the chosen unit", async ({ page }) => {
  await serveWeather(page, 27);
  await page.goto("/");
  await logIn(page);
  await expect(page.getByRole("searchbox")).toBeVisible();
  const before = await (await page.request.get("/api/page")).json();
  const settings = await (await page.request.get("/api/settings")).json();

  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Edit page" }).click();
  await page.getByRole("button", { name: "Header", exact: true }).click();
  const panel = page.locator(".varanda-editor-panel");
  // Without a city there is nothing to show, so it asks for one.
  await panel.getByRole("checkbox", { name: "Weather" }).click();
  await panel.getByRole("searchbox", { name: "City" }).fill("Santos");
  await panel.getByRole("button", { name: "Santos, São Paulo, Brazil" }).click();
  await expect(panel.getByText("Chosen: Santos, São Paulo, Brazil.")).toBeVisible();
  await expect(page.locator(".varanda-header-preview")).toContainText("27°C");
  await page.getByRole("button", { name: "Save" }).click();

  const weather = page.getByRole("button", { name: "Weather in Santos" });
  await expect(weather).toHaveAccessibleDescription(/27°C\s+Rain\s+Santos/);
  await weather.click();
  const details = page.getByRole("dialog", { name: "Weather in Santos" });
  await expect(details).toContainText("Feels like 32°C.");
  await expect(details.getByRole("row", { name: /^Today Rain 80% 31°C 25°C/ })).toBeVisible();
  await expect(details.locator("tbody tr")).toHaveCount(5);
  await page.keyboard.press("Escape");
  await expect(details).toBeHidden();

  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await openSection(page, "Page");
  await page.getByRole("radio", { name: "Fahrenheit" }).check();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await page.goto("/");
  await expect(weather).toContainText("81°F");

  await serveWeather(page, null);
  await page.reload();
  await expect(weather).toContainText("–");
  await weather.click();
  await expect(details).toContainText("No forecast at the moment.");

  const after = await (await page.request.get("/api/page")).json();
  const restored = await page.request.put("/api/page", {
    headers: await editingHeaders(page),
    data: { before: after, after: before },
  });
  expect(restored.ok()).toBe(true);
  await page.request.put("/api/settings", { headers: await editingHeaders(page), data: settings });
});
