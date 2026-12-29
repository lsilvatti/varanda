import { expect, type Page } from "@playwright/test";
import { password } from "./administrator.ts";
import { test } from "./test.ts";

async function logIn(page: Page) {
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

async function add(page: Page, language: "CSS" | "JavaScript", name: string, content: string) {
  await page.getByRole("button", { name: `Add ${language}` }).click();
  const dialog = page.getByRole("dialog", { name: language });
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByLabel("Code").fill(content);
  await dialog.getByRole("button", { name: "Done" }).click();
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
  await page.goto("/settings");
  await logIn(page);
  await expect(page.getByRole("button", { name: "Add CSS" })).toBeVisible();
  await expect(page).toHaveURL("/settings");
  const before = await (await page.request.get("/api/page")).json();
  const service = {
    id: crypto.randomUUID(),
    name: "Touched",
    url: "http://localhost:3100/api/health",
    shownAs: "banner",
    surface: {},
    isChecked: false,
    isShortcut: false,
    icon: null,
    hasIconBackground: false,
    checkAddress: null,
    acceptsInvalidCertificate: false,
  };
  const group = {
    id: crypto.randomUUID(),
    name: "Touched",
    kind: "group" as const,
    columns: 4,
    background: null,
    hasNameBackground: true,
    serviceSurface: {},
    services: [service],
  };
  const after = { ...before, blocks: [...before.blocks, group] };
  await page.request.put("/api/page", { data: { before, after } });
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
  await page.request.put("/api/page", { data: { before: after, after: before } });
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByLabel("Password")).toBeVisible();
  await expect(name).toHaveCSS("color", color);
  await expect.poll(runs).toBeUndefined();
});

test("CSS that hides everything can be undone, even without a session", async ({ page }) => {
  await page.goto("/settings");
  await logIn(page);
  for (const name of ["Draft", "Final", "Broken", "Touch"]) await remove(page, name);
  await add(page, "CSS", "Hides everything", "body { display: none; }");
  await save(page);

  await page.context().clearCookies();
  await page.goto("/");
  await expect(page).toHaveURL("/login");
  await expect(page.getByLabel("Password")).toBeHidden();

  await page.goto("/settings");
  await logIn(page);
  await remove(page, "Hides everything");
  await save(page);
  await page.getByRole("link", { name: "Back to the page" }).click();
  await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
});
