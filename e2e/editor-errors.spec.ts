import { expect } from "@playwright/test";
import { password } from "./administrator.ts";
import { test } from "./test.ts";

test.use({ locale: "pt-BR" });

test("the editor says what is missing in its own words, without getting in the way", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Editar página" }).click();
  const panel = page.locator(".varanda-editor-panel");
  const errors = panel.getByRole("alert");
  const addServer = async () => {
    await page.getByRole("button", { name: "Adicionar bloco" }).click();
    await expect(panel.getByLabel("Nome do grupo")).toBeFocused();
    await panel.getByRole("radio", { name: "Servidor" }).click();
    await panel.getByLabel("Nome").click();
  };

  // Leaving the name shows its error, which must not push the pressed button away.
  await addServer();
  await expect(errors).toHaveCount(0);
  const login = panel.getByText("Autenticação do Glances");
  const box = await login.boundingBox();
  if (!box) throw new Error("The panel is not in place");
  await page.mouse.move(box.x + box.width / 2, box.y + 2);
  await page.mouse.down();
  await expect(panel.getByLabel("Nome")).not.toBeFocused();
  await expect(errors).toHaveCount(0);
  await page.mouse.up();
  await expect(panel.getByLabel("Usuário")).toBeVisible();
  await expect(errors).toHaveText(["Digite um nome."]);

  // Enter and Save show the rest, and lead to the first.
  await panel.getByLabel("Nome").fill("NAS");
  await expect(errors).toHaveCount(0);
  await page.keyboard.press("Enter");
  const address = panel.getByLabel("Endereço do Glances");
  await expect(address).toBeFocused();
  await expect(address).toHaveAccessibleDescription(/Digite um endereço que comece com http:\/\//);
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(address).toBeFocused();
  await expect(errors).toHaveCount(1);
  await address.fill("http://192.168.1.10:61208");
  await page.keyboard.press("Enter");
  await expect(panel).toHaveCount(0);
});
