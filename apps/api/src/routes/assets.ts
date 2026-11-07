import { Hono } from "hono";
import { z } from "zod";
import {
  assetQuerySchema,
  updateAssetSchema,
} from "@phobos/core";
import {
  addTagsToAssets,
  getAsset,
  getAssetFile,
  getFilterOptions,
  listAssets,
  restoreAsset,
  softDeleteAsset,
  toggleFavorite,
  updateAsset,
} from "@phobos/services";
import { requireCtx } from "../lib/context";
import { parseJson } from "../lib/http";
import { serveFile } from "../lib/files";
import { zipResponse } from "../lib/zip";
import { getStorage } from "@phobos/storage";
import { requireCapability } from "@phobos/services";

export const assetRoutes = new Hono();

assetRoutes.get("/workspaces/:ws/assets", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  const query = assetQuerySchema.parse(c.req.query());
  return c.json(await listAssets(ctx, query));
});

assetRoutes.get("/workspaces/:ws/assets/filters", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  return c.json(await getFilterOptions(ctx));
});

assetRoutes.post("/workspaces/:ws/assets/tags", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  const body = await parseJson(
    c,
    z.object({
      assetIds: z.array(z.string().uuid()).min(1).max(200),
      tags: z.array(z.string().trim().min(1).max(60)).min(1).max(30),
    }),
  );
  return c.json(await addTagsToAssets(ctx, body.assetIds, body.tags));
});

assetRoutes.post("/workspaces/:ws/assets/zip", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  requireCapability(ctx, "media:download");
  const body = await parseJson(c, z.object({ assetIds: z.array(z.string().uuid()).min(1).max(100) }));
  const storage = getStorage();
  const entries = [];
  for (const assetId of body.assetIds) {
    const file = await getAssetFile(ctx, assetId, "original");
    entries.push({
      name: `${String(entries.length + 1).padStart(2, "0")}-${file.filename}`,
      stream: await storage.getStream(file.key),
    });
  }
  return zipResponse(entries, "selection-phobos.zip");
});

assetRoutes.get("/workspaces/:ws/assets/:id", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  return c.json(await getAsset(ctx, c.req.param("id")));
});

assetRoutes.patch("/workspaces/:ws/assets/:id", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  const input = await parseJson(c, updateAssetSchema);
  return c.json(await updateAsset(ctx, c.req.param("id"), input));
});

assetRoutes.delete("/workspaces/:ws/assets/:id", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  return c.json(await softDeleteAsset(ctx, c.req.param("id")));
});

assetRoutes.post("/workspaces/:ws/assets/:id/restore", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  return c.json(await restoreAsset(ctx, c.req.param("id")));
});

assetRoutes.post("/workspaces/:ws/assets/:id/favorite", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  return c.json(await toggleFavorite(ctx, c.req.param("id")));
});

assetRoutes.get("/workspaces/:ws/assets/:id/file", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  const variant = z
    .enum(["thumb", "preview", "poster", "video"])
    .default("thumb")
    .parse(c.req.query("variant") ?? "thumb");
  const file = await getAssetFile(ctx, c.req.param("id"), variant);
  return serveFile(c, file.key, file.mimeType, file.filename);
});

assetRoutes.get("/workspaces/:ws/assets/:id/download", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  const file = await getAssetFile(ctx, c.req.param("id"), "original");
  return serveFile(c, file.key, file.mimeType, file.filename, true);
});
