import { expect, test } from "@playwright/test";
import { login, selectFirstAssets } from "./helpers";

test("library loads, searches and opens an asset", async ({ page }) => {
  await login(page);
  await expect(page.locator(".media-tile").first()).toBeVisible();
  await expect(page.getByText(/\d+ médias?/).first()).toBeVisible();

  const search = page.getByLabel("Rechercher");
  await search.fill("cascade");
  await search.press("Enter");
  await expect(page).toHaveURL(/q=cascade/);
  await expect(page.getByRole("heading", { name: /cascade/i }).first()).toBeVisible();

  await page.locator(".media-tile").first().click();
  await expect(page.getByText("Tags suggérés")).toBeVisible();
  await expect(page.getByRole("link", { name: /télécharger/i }).first()).toBeVisible();
  await page.keyboard.press("Escape");
});

test("multi-select exposes bulk actions", async ({ page }) => {
  await login(page);
  await selectFirstAssets(page, 2);
  await expect(page.getByText(/sélectionnés/i).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /partager la sélection/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /tout désélectionner/i })).toBeVisible();
});
