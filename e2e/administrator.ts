import type { Page } from "@playwright/test";

export const password = "correct horse battery";

/** As each language calls what stands between the login and the menu. */
const labels = {
  en: { password: "Password", logIn: "Log in", unlock: "Unlock", editing: "Editing password" },
  pt: { password: "Senha", logIn: "Entrar", unlock: "Liberar", editing: "Senha de edição" },
};
type Language = keyof typeof labels;

/** Only logs in, which shows the Page. Editing stays locked. */
export async function logInOnly(page: Page, language: Language = "en") {
  const names = labels[language];
  await page.getByLabel(names.password, { exact: true }).fill(password);
  await page.getByRole("button", { name: names.logIn, exact: true }).click();
}

/** Gives the Editing Password, in the window that opens on the Page or in the Settings themselves. */
export async function unlockEditing(
  page: Page,
  {
    language = "en",
    editingPassword = password,
  }: { language?: Language; editingPassword?: string } = {},
) {
  const names = labels[language];
  const field = page.getByLabel(names.editing, { exact: true });
  const gear = page.locator(".varanda-menu-button");
  await field.or(gear).first().waitFor();
  const isOnPage = await gear.isVisible();
  if (isOnPage) await gear.click();
  await field.fill(editingPassword);
  await page.getByRole("button", { name: names.unlock, exact: true }).click();
  // Opens by itself, and would be in the way of a test that starts on the Page.
  if (isOnPage) {
    await page.locator("#main-menu").waitFor();
    await page.keyboard.press("Escape");
    await page.locator("#main-menu").waitFor({ state: "hidden" });
  } else {
    await field.waitFor({ state: "hidden" });
  }
}

/** Ready to edit, as most tests need it. */
export async function logIn(page: Page, language: Language = "en") {
  await logInOnly(page, language);
  await unlockEditing(page, { language });
}

/** For requests that a test sends by itself. */
export async function editingHeaders(page: Page) {
  const response = await page.request.post("/api/editing", { data: { password } });
  return { "x-varanda-editing": (await response.json()).token as string };
}
