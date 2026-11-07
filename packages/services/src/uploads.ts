import { and, eq, isNull } from "drizzle-orm";
import { db, asset } from "@phobos/db";
import { getStorage, originalKey } from "@phobos/storage";
import { enqueueMedia } from "@phobos/jobs";
import { badRequest, notFound } from "./errors";
import { newId } from "./ids";
import type { Ctx } from "./scope";
import { requireCapability } from "./scope";
import { logActivity } from "./activity";
import { getFolder } from "./folders";
import { getWorkspaceSummary } from "./workspace";
import { sha256, extensionFromMime } from "./upload-utils";

const IMAGE = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/heic",
  "image/heif",
]);
const VIDEO = new Set([
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "video/x-m4v",
]);
const MAX_BYTES = 2 * 1024 * 1024 * 1024;

export async function preparePresignedUpload(
  ctx: Ctx,
  input: {
    filename: string;
    mimeType: string;
    sizeBytes: number;
    folderId?: string | null;
  },
) {
  requireCapability(ctx, "media:upload");
  if (input.sizeBytes <= 0) throw badRequest("Empty file");
  if (input.sizeBytes > MAX_BYTES) throw badRequest("File exceeds the 2 GB limit");
  const mime = input.mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!IMAGE.has(mime) && !VIDEO.has(mime)) {
    throw badRequest("Unsupported file type");
  }
  if (input.folderId) await getFolder(ctx, input.folderId);
  const summary = await getWorkspaceSummary(ctx.workspaceId);
  if (summary.usedBytes + input.sizeBytes > summary.quotaBytes) {
    throw badRequest("Storage quota reached");
  }

  const id = newId();
  const key = originalKey(ctx.workspaceId, id, extensionFromMime(mime));
  const uploadUrl = await getStorage().presignPut(key, mime);
  if (!uploadUrl) return { mode: "local" as const };

  const cleanTitle =
    input.filename
      .replace(/\.[^.]+$/, "")
      .replace(/[_-]+/g, " ")
      .trim()
      .slice(0, 160) || "Sans titre";

  await db.insert(asset).values({
    id,
    workspaceId: ctx.workspaceId,
    folderId: input.folderId ?? null,
    uploadedBy: ctx.userId,
    kind: IMAGE.has(mime) ? "image" : "video",
    status: "uploading",
    title: cleanTitle,
    originalFilename: input.filename,
    mimeType: mime,
    sizeBytes: input.sizeBytes,
    aiStatus: "pending",
    originalKey: key,
  });

  return { mode: "s3" as const, assetId: id, uploadUrl, key };
}

export async function completePresignedUpload(ctx: Ctx, assetId: string) {
  requireCapability(ctx, "media:upload");
  const [row] = await db
    .select()
    .from(asset)
    .where(and(eq(asset.id, assetId), eq(asset.workspaceId, ctx.workspaceId)))
    .limit(1);
  if (!row) throw notFound("Upload not found");
  if (row.status !== "uploading") return { id: row.id };
  const exists = await getStorage().exists(row.originalKey);
  if (!exists) throw badRequest("The uploaded object was not found");
  await db
    .update(asset)
    .set({ status: "processing", updatedAt: new Date() })
    .where(eq(asset.id, assetId));
  await logActivity(ctx, "asset.uploaded", "asset", assetId, {
    filename: row.originalFilename,
    kind: row.kind,
  });
  try {
    await enqueueMedia({ assetId, workspaceId: ctx.workspaceId });
  } catch (error) {
    console.warn("[upload] could not enqueue media job", error);
  }
  return { id: assetId };
}

export async function createAssetFromBuffer(
  ctx: Ctx,
  input: {
    buffer: Buffer;
    filename: string;
    mimeType: string;
    sizeBytes?: number;
    folderId?: string | null;
  },
) {
  requireCapability(ctx, "media:upload");
  const size = input.sizeBytes ?? input.buffer.byteLength;
  if (size <= 0) throw badRequest("Empty file");
  if (size > MAX_BYTES) throw badRequest("File exceeds the 2 GB limit");
  const mime = input.mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!IMAGE.has(mime) && !VIDEO.has(mime)) {
    throw badRequest("Unsupported file type");
  }
  const kind = IMAGE.has(mime) ? "image" : "video";
  if (input.folderId) await getFolder(ctx, input.folderId);

  const summary = await getWorkspaceSummary(ctx.workspaceId);
  if (summary.usedBytes + size > summary.quotaBytes) {
    throw badRequest("Storage quota reached");
  }

  const checksum = sha256(input.buffer);
  const [duplicate] = await db
    .select({ id: asset.id })
    .from(asset)
    .where(
      and(
        eq(asset.workspaceId, ctx.workspaceId),
        eq(asset.checksum, checksum),
        isNull(asset.deletedAt),
      ),
    )
    .limit(1);

  const id = newId();
  const key = originalKey(ctx.workspaceId, id, extensionFromMime(mime));
  await getStorage().put(key, input.buffer, mime);

  const cleanTitle =
    input.filename
      .replace(/\.[^.]+$/, "")
      .replace(/[_-]+/g, " ")
      .trim()
      .slice(0, 160) || "Sans titre";

  const [row] = await db
    .insert(asset)
    .values({
      id,
      workspaceId: ctx.workspaceId,
      folderId: input.folderId ?? null,
      uploadedBy: ctx.userId,
      kind,
      status: "processing",
      title: cleanTitle,
      originalFilename: input.filename,
      mimeType: mime,
      sizeBytes: size,
      checksum,
      aiStatus: "pending",
      originalKey: key,
    })
    .returning();

  if (!row) throw notFound("Asset creation failed");

  await logActivity(ctx, "asset.uploaded", "asset", id, {
    filename: input.filename,
    kind,
    duplicate: Boolean(duplicate),
  });

  try {
    await enqueueMedia({ assetId: id, workspaceId: ctx.workspaceId });
  } catch (error) {
    console.warn("[upload] could not enqueue media job", error);
  }

  return { id, duplicateOf: duplicate?.id ?? null };
}
