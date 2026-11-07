import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("upload a file through the UI and process it", async ({ page }) => {
  await login(page);
  await page.locator('input[type="file"]').setInputFiles("seed/assets/food.jpg");
  await expect(page.getByText(/média importé/i)).toBeVisible({ timeout: 20_000 });

  const meResponse = await page.request.get("/api/v1/me");
  const me = (await meResponse.json()) as { workspace: { id: string } };
  const workspaceId = me.workspace.id;
  let assetId: string | null = null;
  await expect
    .poll(
      async () => {
        const response = await page.request.get(
          `/api/v1/workspaces/${workspaceId}/assets?q=food&limit=20`,
        );
        const body = (await response.json()) as {
          items: Array<{ id: string; title: string; status: string; originalFilename: string }>;
        };
        const uploaded = body.items.find(
          (asset) => asset.originalFilename === "food.jpg" && asset.title === "food",
        );
        assetId = uploaded?.id ?? null;
        return uploaded?.status;
      },
      { timeout: 20_000, intervals: [1000, 2000, 3000] },
    )
    .toBe("ready");

  if (assetId) {
    await page.request.delete(`/api/v1/workspaces/${workspaceId}/assets/${assetId}`);
  }
});
