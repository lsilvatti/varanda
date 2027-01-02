import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import { editingHeaders, logIn } from "./administrator.ts";
import { test } from "./test.ts";

test("a Block the Administrator lets collapse stays collapsed in this browser", async ({
  page,
}) => {
  await page.goto("/");
  await logIn(page);
  await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
  const before = await (await page.request.get("/api/page")).json();
  const service = {
    id: randomUUID(),
    name: "Printer",
    url: "http://localhost:3100/api/health",
    shownAs: "banner",
    size: null,
    surface: {},
    isChecked: false,
    isShortcut: false,
    icon: null,
    hasIconBackground: false,
    checkAddress: null,
    acceptsInvalidCertificate: false,
    integration: null,
  };
  const attic = {
    kind: "group",
    id: randomUUID(),
    name: "Attic",
    columns: 4,
    isCollapsible: false,
    background: null,
    hasNameBackground: true,
    serviceSurface: {},
    services: [service],
  };
  const after = { ...before, blocks: [...before.blocks, attic] };
  await page.request.put("/api/page", {
    headers: await editingHeaders(page),
    data: { before, after },
  });
  await page.reload();

  const group = page.getByRole("region", { name: "Attic" });
  // The search also offers the web, with the same name in its link.
  const printer = page.getByRole("link", { name: "Printer", exact: true });
  const toggle = group.getByRole("button", { name: "Contents of Attic" });
  await expect(printer).toBeVisible();
  await expect(toggle).toHaveCount(0);
  const openName = await group.getByRole("heading").boundingBox();

  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Edit page" }).click();
  await page.getByRole("button", { name: "Edit Attic" }).click();
  await page.getByRole("checkbox", { name: "Can be collapsed" }).check();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  // The arrow moves nothing: the name keeps the height it has without one.
  const row = await group.locator(".varanda-block-heading").boundingBox();
  expect(row?.height).toBe(openName?.height);

  // Anywhere on the row, not only on the arrow.
  await group.locator(".varanda-block-heading").click({ position: { x: 20, y: 20 } });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(printer).toHaveCount(0);

  // Closed at once after a reload, without sliding. The keyboard skips what is hidden.
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  const content = group.locator(".varanda-block-content");
  expect((await content.boundingBox())?.height).toBe(0);
  await toggle.focus();
  await page.keyboard.press("Tab");
  await expect(group.locator(":focus")).toHaveCount(0);

  await page.getByRole("searchbox").fill("printer");
  await expect(printer).toBeVisible();
  await page.getByRole("searchbox").fill("");
  await expect(printer).toHaveCount(0);

  await toggle.press("Enter");
  await expect(printer).toBeVisible();
  await expect(toggle).toBeFocused();

  const saved = await (await page.request.get("/api/page")).json();
  const restored = await page.request.put("/api/page", {
    headers: await editingHeaders(page),
    data: { before: saved, after: before },
  });
  expect(restored.ok()).toBe(true);
});
