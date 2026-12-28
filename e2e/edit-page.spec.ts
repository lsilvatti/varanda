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
  const dialog = page.getByRole("dialog");
  await page.getByLabel("Group name").fill("Media");
  await dialog.getByRole("button", { name: "Add" }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "Add Group" }).click();
  await page.getByLabel("Group name").fill("Network");
  await page.keyboard.press("Enter");

  for (const name of ["Plex", "Jellyfin", "Router"]) {
    await page.getByRole("button", { name: "Add Service to Media" }).click();
    await dialog.getByLabel("Name").fill(name);
    await dialog.getByLabel("Link").fill(`http://localhost:3100/api/health?${name}`);
    await dialog.getByRole("button", { name: "Add" }).click();
    await expect(page.getByRole("button", { name: `Edit ${name}` })).toBeVisible();
  }

  // By dragging: Jellyfin before Plex, Router to the empty Group, and that Group to the front.
  const services = (group: string) =>
    page.getByRole("region", { name: group }).locator(".varanda-service-name");
  const top = { targetPosition: { x: 60, y: 6 } };
  await page.getByRole("button", { name: "Move Jellyfin" }).dragTo(services("Media").first(), top);
  await expect(services("Media")).toHaveText(["Jellyfin", "Plex", "Router"]);
  await page
    .getByRole("button", { name: "Move Router" })
    .dragTo(page.getByRole("button", { name: "Add Service to Network" }));
  await expect(services("Network")).toHaveText(["Router"]);
  const groups = page.getByRole("main").getByRole("heading", { level: 2 });
  await page
    .getByRole("button", { name: "Move Network" })
    .dragTo(page.getByRole("region", { name: "Media" }), { targetPosition: { x: 20, y: 150 } });
  await expect(groups).toHaveText(["Network", "Media"]);

  // The same with the keyboard. The focus stays on what moves, also from one Group to the next.
  await page.getByRole("button", { name: "Move Router" }).press("ArrowRight");
  await expect(services("Media")).toHaveText(["Router", "Jellyfin", "Plex"]);
  await expect(page.getByRole("button", { name: "Move Router" })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(services("Network")).toHaveText(["Router"]);

  // Its right edge makes a Group wider, by hand and with the keyboard.
  const media = page.getByRole("region", { name: "Media" });
  const width = page.getByRole("slider", { name: "Width of Media" });
  const edge = await width.boundingBox();
  const grid = await page.locator(".varanda-groups").boundingBox();
  if (!edge || !grid) throw new Error("The editor is not in place");
  await page.mouse.move(edge.x + edge.width / 2, edge.y + edge.height / 2);
  await page.mouse.down();
  await page.mouse.move(edge.x + edge.width / 2 + grid.width / 6, edge.y + edge.height / 2);
  await page.mouse.up();
  await expect(media).toHaveAttribute("data-columns", "6");
  await width.press("ArrowRight");
  await expect(media).toHaveAttribute("data-columns", "7");

  await page.getByRole("button", { name: "Edit Plex" }).click();
  await dialog.getByLabel("Show as").selectOption("Tile");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toHaveCount(0);

  await page.getByRole("button", { name: "Edit Router" }).click();
  await dialog.getByRole("button", { name: "Delete Router" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(services("Network")).toHaveCount(0);

  await page.getByRole("link", { name: "Done" }).click();
  await page.reload();
  // Network has no Services, so only the editor shows it.
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Media"]);
  await expect(page.getByRole("listitem").getByRole("link")).toHaveText(["Jellyfin", "Plex"]);
  await expect(page.getByRole("listitem").getByText(/^Online/)).toHaveCount(2);
  await expect(page.getByRole("region", { name: "Media" })).toHaveAttribute("data-columns", "7");
  await expect(page.locator('[data-name="Plex"]')).toHaveAttribute("data-shown-as", "tile");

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
