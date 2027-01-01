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
  const dialog = page.getByRole("dialog");
  const dialogErrors = dialog.getByRole("alert");
  const openServerConfig = async () => {
    await page.getByRole("button", { name: "Adicionar bloco" }).click();
    await dialog.getByRole("button", { name: /Servidor \(Glances\)/ }).click();
    await expect(dialog.getByLabel("Nome")).toBeFocused();
  };

  // Leaving the name shows its error, which must not push the pressed button away.
  await openServerConfig();
  await expect(dialogErrors).toHaveCount(0);
  const login = dialog.getByText("Autenticação do Glances");
  const box = await login.boundingBox();
  if (!box) throw new Error("The dialog is not in place");
  await page.mouse.move(box.x + box.width / 2, box.y + 2);
  await page.mouse.down();
  await expect(dialog.getByLabel("Nome")).not.toBeFocused();
  await expect(dialogErrors).toHaveCount(0);
  await page.mouse.up();
  await expect(dialog.getByLabel("Usuário")).toBeVisible();
  await expect(dialogErrors).toHaveText(["Digite um nome."]);

  // Submitting shows the rest, and leads to the first invalid field.
  await dialog.getByLabel("Nome").fill("NAS");
  await expect(dialogErrors).toHaveCount(0);
  await dialog.getByRole("button", { name: "Adicionar servidor" }).click();
  const dialogAddress = dialog.getByLabel("Endereço do Glances");
  await expect(dialogAddress).toBeFocused();
  await expect(dialogAddress).toHaveAccessibleDescription(
    /Digite um endereço que comece com http:\/\//,
  );
  await dialogAddress.fill("http://192.168.1.10:61208");
  await dialog.getByRole("button", { name: "Adicionar servidor" }).click();
  await expect(panel).toBeVisible();

  // In the summary panel too, Save catches an invalid address and leads back to it.
  const panelAddress = panel.getByLabel("Endereço do Glances");
  await panelAddress.fill("");
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(panelAddress).toBeFocused();
  await expect(panel.getByRole("alert")).toHaveCount(1);
  await panelAddress.fill("http://192.168.1.10:61208");
  await panel.getByRole("button", { name: "Concluir" }).click();
  await expect(panel).toHaveCount(0);
});
