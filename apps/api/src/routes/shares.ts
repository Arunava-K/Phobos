import { Hono } from "hono";
import { z } from "zod";
import { createShareSchema } from "@phobos/core";
import {
  createShare,
  getAssetFile,
  getShareAccess,
  getShareDownload,
  getSharePage,
  listShares,
  recordShareDownload,
  revokeShare,
} from "@phobos/services";
import { getStorage } from "@phobos/storage";
import { requireCtx } from "../lib/context";
import { parseJson } from "../lib/http";
import { serveFile } from "../lib/files";
import { zipResponse } from "../lib/zip";

export const shareRoutes = new Hono();

shareRoutes.get("/workspaces/:ws/shares", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  return c.json({ items: await listShares(ctx) });
});

shareRoutes.post("/workspaces/:ws/shares", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  const input = await parseJson(c, createShareSchema);
  return c.json(await createShare(ctx, input), 201);
});

shareRoutes.post("/workspaces/:ws/shares/:id/revoke", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  return c.json(await revokeShare(ctx, c.req.param("id")));
});

shareRoutes.get("/workspaces/:ws/shares/:publicId", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  return c.json(await getSharePage(ctx, c.req.param("publicId")));
});

shareRoutes.get("/workspaces/:ws/shares/:publicId/assets/:assetId/file", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  const access = await getShareAccess(ctx, c.req.param("publicId"));
  if (!access.available) {
    return c.json({ error: "Share unavailable", code: "share_unavailable" }, 410);
  }
  if (!access.assetIds.includes(c.req.param("assetId"))) {
    return c.json({ error: "Not found", code: "not_found" }, 404);
  }
  const variant = z
    .enum(["thumb", "preview", "poster", "video"])
    .default("thumb")
    .parse(c.req.query("variant") ?? "thumb");
  const file = await getAssetFile(ctx, c.req.param("assetId"), variant);
  return serveFile(c, file.key, file.mimeType, file.filename);
});

shareRoutes.get("/workspaces/:ws/shares/:publicId/download/:assetId", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  const access = await getShareAccess(ctx, c.req.param("publicId"));
  if (!access.available || !access.allowDownload) {
    return c.json({ error: "Downloads are disabled", code: "forbidden" }, 403);
  }
  if (!access.assetIds.includes(c.req.param("assetId"))) {
    return c.json({ error: "Not found", code: "not_found" }, 404);
  }
  await recordShareDownload(access.shareId);
  const file = await getAssetFile(ctx, c.req.param("assetId"), "original");
  return serveFile(c, file.key, file.mimeType, file.filename, true);
});

shareRoutes.get("/workspaces/:ws/shares/:publicId/zip", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  const payload = await getShareDownload(ctx, c.req.param("publicId"));
  const storage = getStorage();
  const entries = [];
  for (const asset of payload.assets) {
    entries.push({
      name: `${String(entries.length + 1).padStart(2, "0")}-${asset.originalFilename}`,
      stream: await storage.getStream(asset.originalKey),
    });
  }
  await recordShareDownload(payload.share.id);
  return zipResponse(entries, `${payload.share.title.replace(/[^a-z0-9-_]+/gi, "-") || "partage"}.zip`);
});
