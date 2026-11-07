import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("viewer cannot upload, edit, share or delete", async ({ page }) => {
  await login(page, "viewer@phobos.local", "password123");
  await expect(page.getByRole("button", { name: /importer/i })).toHaveCount(0);

  await page.locator(".media-tile").first().hover();
  await page.locator(".media-tile").first().getByRole("button", { name: "Sélectionner" }).click({ force: true });
  await expect(page.getByText(/sélectionné/i).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /partager la sélection/i })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /déplacer/i })).toHaveCount(0);

  await page.locator(".media-tile").first().click();
  await expect(page.getByText("Tags suggérés")).toBeVisible();
  await expect(page.getByRole("button", { name: "Partager" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Corbeille" })).toHaveCount(0);
  await expect(page.getByText("Enregistrer", { exact: true })).toHaveCount(0);
});
