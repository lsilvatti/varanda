import { expect, type Page } from "@playwright/test";
import { editingHeaders, logIn } from "./administrator.ts";
import { openSection } from "./settings.ts";
import { test } from "./test.ts";

async function add(page: Page, language: "CSS" | "JavaScript", name: string, content: string) {
  await page.getByRole("button", { name: `Add ${language}` }).click();
  const dialog = page.getByRole("dialog", { name: language });
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByLabel("Code").fill(content);
  await dialog.getByRole("button", { name: "Apply" }).click();
}

async function remove(page: Page, name: string) {
  await page.getByRole("button", { name: `Delete ${name}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
}

async function save(page: Page) {
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
}

const color = "rgb(200, 30, 90)";
const code = {
  css: `.varanda-brand-name { color: ${color}; }`,
  javaScript: `
    window.runs = (window.runs ?? 0) + 1;
    document.querySelector(".varanda-group-name").dataset.touched = "yes";
  `,
};

test("custom code changes the Page and stays out of where it could do harm", async ({ page }) => {
  const name = page.locator(".varanda-brand-name");
  const runs = () => page.evaluate(() => (window as { runs?: number }).runs);
  await page.goto("/settings/code");
  await logIn(page);
  await expect(page.getByRole("button", { name: "Add CSS" })).toBeVisible();
  await expect(page).toHaveURL("/settings/code");
  const before = await (await page.request.get("/api/page")).json();
  const service = {
    id: crypto.randomUUID(),
    name: "Touched",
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
  const group = {
    id: crypto.randomUUID(),
    name: "Touched",
    kind: "group" as const,
    columns: 4,
    isCollapsible: false,
    background: null,
    hasNameBackground: true,
    serviceSurface: {},
    services: [service],
  };
  const after = { ...before, blocks: [...before.blocks, group] };
  await page.request.put("/api/page", {
    headers: await editingHeaders(page),
    data: { before, after },
  });
  await page.reload();
  await add(page, "CSS", "Final", code.css);
  await add(page, "CSS", "Draft", ".varanda-brand-name { color: black; } .unclosed {");
  await page.getByRole("button", { name: "Move Final down" }).click();
  await add(page, "JavaScript", "Broken", "nothing.exists();");
  await add(page, "JavaScript", "Touch", code.javaScript);
  await save(page);
  await expect(name).not.toHaveCSS("color", color);
  expect(await runs()).toBeUndefined();

  await page.getByRole("link", { name: "Back to the page" }).click();
  await expect(name).toHaveCSS("color", color);
  await expect(page.locator(".varanda-group-name").first()).toHaveAttribute("data-touched", "yes");
  expect(await runs()).toBe(1);

  // What the script started must not live on in the Settings, nor on the login screen.
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await openSection(page, "Custom code");
  await expect(page.getByRole("list", { name: "CSS" }).getByRole("listitem")).toContainText([
    "Draft",
    "Final",
  ]);
  await page.getByRole("button", { name: "Edit Final" }).click();
  await expect(page.getByRole("textbox", { name: "Code" })).toHaveValue(code.css);
  await page.keyboard.press("Escape");
  await expect(name).not.toHaveCSS("color", color);
  await expect.poll(runs).toBeUndefined();

  await page.goto("/");
  await expect.poll(runs).toBe(1);
  await page.request.put("/api/page", {
    headers: await editingHeaders(page),
    data: { before: after, after: before },
  });
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await openSection(page, "Access and editing");
  await page.getByRole("button", { name: "End the login in this browser" }).click();
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
  await page.goto("/");
  await expect(page.getByLabel("Password")).toBeVisible();
  await expect(name).toHaveCSS("color", color);
  await expect.poll(runs).toBeUndefined();
});

test("the code dialog keeps what is typed only when applied", async ({ page }) => {
  await page.goto("/settings/code");
  await logIn(page);
  const addCss = page.getByRole("button", { name: "Add CSS" });
  const list = page.getByRole("list", { name: "CSS" });
  const pieces = list.getByRole("listitem");
  await expect(addCss).toBeVisible();
  const count = await pieces.count();
  const dialog = page.getByRole("dialog", { name: "CSS" });
  const question = page.getByRole("dialog", { name: "Discard the code you typed?" });

  await addCss.click();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(addCss).toBeFocused();
  await expect(pieces).toHaveCount(count);

  await addCss.click();
  await dialog.getByLabel("Code").fill("a {}");
  // Repeated, because browsers give in to a second Escape when only the dialog refuses it.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    await page.keyboard.press("Escape");
    await expect(question).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(question).toBeHidden();
    await expect(dialog.getByLabel("Code")).toHaveValue("a {}");
  }
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await question.getByRole("button", { name: "Discard" }).click();
  await expect(dialog).toBeHidden();
  await expect(pieces).toHaveCount(count);
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeDisabled();

  // Over the limit it still applies.
  await addCss.click();
  await dialog.getByLabel("Code").fill("a".repeat(200_001));
  await dialog.getByRole("button", { name: "Apply" }).click();
  await expect(dialog).toBeHidden();
  await expect(pieces).toHaveCount(count + 1);
});

test("CSS that hides everything can be undone, even without a session", async ({ page }) => {
  await page.goto("/settings/code");
  await logIn(page);
  for (const name of ["Draft", "Final", "Broken", "Touch"]) await remove(page, name);
  await add(page, "CSS", "Hides everything", "body { display: none; }");
  await save(page);

  await page.context().clearCookies();
  await page.goto("/");
  await expect(page).toHaveURL("/login");
  await expect(page.getByLabel("Password")).toBeHidden();

  await page.goto("/settings/code");
  await logIn(page);
  await remove(page, "Hides everything");
  await save(page);
  await page.getByRole("link", { name: "Back to the page" }).click();
  await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
});
