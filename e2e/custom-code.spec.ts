import { expect, type Page, test } from "@playwright/test";
import { password } from "./administrator.ts";

async function logIn(page: Page) {
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

async function save(page: Page, code: { css: string; javaScript: string }) {
  await page.getByLabel("Custom CSS").fill(code.css);
  await page.getByLabel("Custom JavaScript").fill(code.javaScript);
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
  await expect(page.getByLabel("Custom CSS")).toBeVisible();
  await expect(page).toHaveURL("/settings");
  const created = await page.request.post("/api/groups", { data: { name: "Touched" } });
  const groupId = (await created.json()).groups.at(-1).id;
  const service = { name: "Touched", url: "http://localhost:3100/api/health", groupId };
  const added = await page.request.post("/api/services", {
    data: { ...service, isChecked: false, checkAddress: null, acceptsInvalidCertificate: false },
  });
  const serviceId = (await added.json()).groups.at(-1).services[0].id;
  await save(page, code);
  await expect(name).not.toHaveCSS("color", color);
  expect(await runs()).toBeUndefined();

  await page.getByRole("link", { name: "Back to the page" }).click();
  await expect(name).toHaveCSS("color", color);
  await expect(page.locator(".varanda-group-name").first()).toHaveAttribute("data-touched", "yes");
  expect(await runs()).toBe(1);

  // What the script started must not live on in the Settings, nor on the login screen.
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByLabel("Custom CSS")).toHaveValue(code.css);
  await expect(name).not.toHaveCSS("color", color);
  await expect.poll(runs).toBeUndefined();

  await page.goto("/");
  await expect.poll(runs).toBe(1);
  await page.request.delete(`/api/services/${serviceId}`);
  await page.request.delete(`/api/groups/${groupId}`);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByLabel("Password")).toBeVisible();
  await expect(name).toHaveCSS("color", color);
  await expect.poll(runs).toBeUndefined();
});

test("CSS that hides everything can be undone, even without a session", async ({ page }) => {
  await page.goto("/settings");
  await logIn(page);
  await save(page, { css: "body { display: none; }", javaScript: "" });

  await page.context().clearCookies();
  await page.goto("/");
  await expect(page).toHaveURL("/login");
  await expect(page.getByLabel("Password")).toBeHidden();

  await page.goto("/settings");
  await logIn(page);
  await save(page, { css: "", javaScript: "" });
  await page.getByRole("link", { name: "Back to the page" }).click();
  await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
});
