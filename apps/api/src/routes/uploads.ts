import { Hono } from "hono";
import { z } from "zod";
import {
  completePresignedUpload,
  createAssetFromBuffer,
  getAsset,
  preparePresignedUpload,
} from "@phobos/services";
import { requireCtx } from "../lib/context";
import { parseJson } from "../lib/http";

export const uploadRoutes = new Hono();

uploadRoutes.post("/workspaces/:ws/uploads/presign", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  const input = await parseJson(
    c,
    z.object({
      filename: z.string().min(1).max(255),
      mimeType: z.string().min(1).max(120),
      sizeBytes: z.number().int().positive(),
      folderId: z.string().uuid().nullable().optional(),
    }),
  );
  return c.json(await preparePresignedUpload(ctx, input));
});

uploadRoutes.post("/workspaces/:ws/uploads/:id/complete", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  const result = await completePresignedUpload(ctx, c.req.param("id"));
  return c.json({ ...result, asset: await getAsset(ctx, result.id) });
});

uploadRoutes.post("/workspaces/:ws/uploads", async (c) => {
  const ctx = await requireCtx(c, c.req.param("ws"));
  const body = await c.req.parseBody();
  const file = body["file"];
  if (!(file instanceof File)) {
    return c.json({ error: "A file is required", code: "bad_request" }, 400);
  }
  if (file.size > 2 * 1024 * 1024 * 1024) {
    return c.json({ error: "File exceeds the 2 GB limit", code: "bad_request" }, 400);
  }
  const folderId = typeof body["folderId"] === "string" && body["folderId"] ? body["folderId"] : null;
  const result = await createAssetFromBuffer(ctx, {
    buffer: Buffer.from(await file.arrayBuffer()),
    filename: file.name,
    mimeType: file.type || "application/octet-stream",
    sizeBytes: file.size,
    folderId,
  });
  const asset = await getAsset(ctx, result.id);
  return c.json({ ...result, asset }, 201);
});
