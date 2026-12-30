import { expect } from "@playwright/test";
import { password } from "./administrator.ts";
import { startGlances } from "./glances.ts";
import { test } from "./test.ts";

test("a Server shows its figures, and says when it stops answering", async ({ page }) => {
  // Two questions, five seconds apart, have to fail.
  test.setTimeout(40_000);
  const glances = await startGlances();
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Edit page" }).click();
  await page.getByRole("button", { name: "Add Block" }).click();
  await page.getByRole("button", { name: "Server", exact: true }).click();

  const panel = page.locator(".varanda-editor-panel");
  const server = page.getByRole("region", { name: "NAS" });
  await expect(panel.getByLabel("Name")).toBeFocused();
  await page.keyboard.type("NAS");
  await panel.getByLabel("Link (optional)").fill("https://nas.example.com");
  await expect(server.getByRole("link", { name: "NAS" })).toHaveCount(0);
  await panel.getByLabel("Glances address").fill(glances.address);
  await panel.getByRole("button", { name: "Test the connection" }).click();
  await expect(panel.getByRole("alert")).toHaveText("Glances refused the user or the password.");
  await panel.getByText("Glances authentication").click();
  await panel.getByLabel("Password", { exact: true }).fill("secret");
  await panel.getByRole("button", { name: "Test the connection" }).click();
  await expect(panel.getByRole("status")).toHaveText(
    "Connected: Processor, Memory, 1 GPU, 2 disks.",
  );
  await expect(server.getByText("23%")).toBeVisible();

  // Just added, so it is the last Block.
  await expect(panel.getByRole("button", { name: "Move earlier" })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Move later" })).toBeDisabled();
  await panel.getByRole("radio", { name: "History" }).check();
  await panel.getByRole("radio", { name: "List" }).check();
  await expect(server).toHaveAttribute("data-layout", "list");
  await panel.getByText("What to show").click();
  await expect(server.locator("[data-is-almost-full]")).toHaveCount(1);
  await panel.getByRole("slider", { name: "Mark from 90% in use" }).fill("50");
  await expect(server.locator("[data-is-almost-full]")).toHaveCount(2);
  await panel.getByRole("checkbox", { name: /^Mark memory/ }).uncheck();
  await expect(server.locator("[data-is-almost-full]")).toHaveCount(0);
  await panel.getByRole("checkbox", { name: /^Mark memory/ }).check();
  await panel.getByRole("slider", { name: "Mark from 90% in use" }).fill("93");
  await panel.getByRole("button", { name: "Options for Disks" }).click();
  await panel
    .getByRole("textbox", { name: "Display name", description: "/mnt/films" })
    .fill("Films");
  await panel.getByRole("checkbox", { name: "GPU" }).uncheck();
  await panel.getByRole("button", { name: "Options for Disks" }).click();
  await panel.getByRole("button", { name: "Options for Memory" }).click();
  await panel.getByRole("textbox", { name: "Label" }).fill("RAM");
  await panel.getByRole("combobox", { name: "Style" }).selectOption("Ring");
  await panel.getByRole("button", { name: "Move Memory", exact: true }).press("ArrowUp");
  await expect(page.getByText("Memory is now at position 1.")).toBeAttached();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("searchbox")).toBeVisible();
  await page.reload();

  await expect(server).toHaveAttribute("data-layout", "list");
  await expect(server.getByRole("link", { name: "NAS" })).toHaveAttribute(
    "href",
    "https://nas.example.com",
  );
  await expect(server.locator("dt")).toHaveText(["RAM", "Processor", "System disk", "Films"]);
  await expect(server.locator(".varanda-figure-model")).toHaveText(["Intel Core i5-8500T"]);
  await expect(server.locator("[data-is-almost-full]")).toContainText("Films");
  // Disks change too slowly for a chart.
  await expect(server.locator(".varanda-history")).toHaveCount(1);
  await expect(server.locator(".varanda-ring")).toHaveCount(1);
  await expect(server.locator(".varanda-meter")).toHaveCount(2);
  await expect(server.getByTitle(/: 23%$/)).toBeVisible();
  // Readable without pointing at a column.
  await expect(server.getByText("5 min · min 23% · max 23%")).toBeVisible();
  await expect(server.getByText("16 GB of 32 GB")).toBeVisible();
  await expect(server.getByText("On for 12 days")).toBeVisible();

  // The password is still there, but the browser cannot see it.
  const saved = await (await page.request.get("/api/page")).text();
  expect(saved).toContain('"password":{"kind":"stored"}');
  expect(saved).not.toContain("secret");

  glances.stop();
  await expect(server).toHaveAttribute("data-status", "offline", { timeout: 20_000 });
  await expect(server.getByText(/^No answer since/)).toBeVisible();
  await expect(server.locator("dt")).toHaveCount(0);
});
