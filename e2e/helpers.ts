import { expect, type Page } from "@playwright/test";

export async function login(
  page: Page,
  email = "admin@phobos.local",
  password = "password123",
) {
  await page.goto("/login");
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.getByRole("button", { name: /se connecter/i }).click();
  await page.waitForURL("**/library", { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: /tous les médias/i })).toBeVisible();
}

export async function selectFirstAssets(page: Page, count = 2) {
  const tiles = page.locator(".media-tile");
  await expect(tiles.first()).toBeVisible();
  for (let i = 0; i < count; i++) {
    await tiles.nth(i).hover();
    await tiles.nth(i).getByRole("button", { name: "Sélectionner" }).click({ force: true });
  }
}
