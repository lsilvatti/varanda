import { expect, test } from "@playwright/test";

test("a new installation says it is waiting to be set up", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Varanda" })).toBeVisible();
  await expect(page.getByText("This installation is waiting to be set up.")).toBeVisible();
});

test.describe("in a Portuguese browser", () => {
  test.use({ locale: "pt-BR" });

  test("the page is shown in Portuguese", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByText("Esta instalação aguarda a configuração inicial.")).toBeVisible();
  });
});
