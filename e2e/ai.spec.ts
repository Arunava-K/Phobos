import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("AI suggestions can be reviewed and accepted", async ({ page }) => {
  await login(page);
  await page.goto("/suggestions");
  await expect(page.getByRole("heading", { name: /suggestions de tags/i })).toBeVisible();
  await expect(page.getByText(/Xenova\/clip|phobos-stub/i).first()).toBeVisible();

  const accept = page.getByRole("button", { name: /^Accepter / }).first();
  await expect(accept).toBeVisible();
  await accept.click();
  await expect(page.getByText("Tags ajoutés.")).toBeVisible();
});
