import { expect, test } from "@playwright/test";
import { login, selectFirstAssets } from "./helpers";

test("create, open and revoke a share", async ({ page }) => {
  await login(page);
  await selectFirstAssets(page, 2);
  const title = `E2E partage ${Date.now()}`;

  await page.getByRole("button", { name: /partager la sélection/i }).click();
  await expect(page.getByRole("heading", { name: /créer un partage/i })).toBeVisible();
  await page.locator("#share-title").fill(title);
  await page.getByRole("button", { name: "Créer le partage" }).click();
  await expect(page.getByRole("heading", { name: "Partage créé" })).toBeVisible();

  const link = await page.locator("input[readonly]").inputValue();
  expect(link).toContain("/s/");
  await page.getByRole("dialog").getByRole("button", { name: "Fermer" }).last().click();

  await page.goto(link);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByRole("link", { name: /télécharger tout/i })).toBeVisible();

  await page.goto("/shares");
  const row = page.locator("div.grid").filter({ hasText: title }).last();
  await expect(row).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await row.getByRole("button", { name: "Révoquer" }).click();
  await expect(row.getByText("Révoqué")).toBeVisible();

  await page.goto(link);
  await expect(page.getByText("Ce partage n'est plus disponible.")).toBeVisible();
});
