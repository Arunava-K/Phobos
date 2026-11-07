import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db, asset, share, shareItem, user } from "@phobos/db";
import type { ShareDto } from "@phobos/core";
import { can } from "@phobos/core";
import { forbidden, notFound } from "./errors";
import { publicId as makePublicId, newId } from "./ids";
import type { Ctx } from "./scope";
import { requireCapability } from "./scope";
import { logActivity } from "./activity";
import { getAssetsByIds } from "./assets";

async function mapShareRow(ctx: Ctx, row: any): Promise<ShareDto> {
  return {
    id: row.id,
    publicId: row.publicId,
    title: row.title,
    description: row.description,
    coverAssetId: row.coverAssetId,
    expiresAt: row.expiresAt?.toISOString() ?? null,
    allowDownload: row.allowDownload,
    viewCount: row.viewCount,
    downloadCount: row.downloadCount,
    revokedAt: row.revokedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    createdBy: row.createdBy,
    creatorName: row.creatorName ?? "Inconnu",
    itemCount: Number(row.itemCount ?? 0),
    coverThumb: null,
  };
}

export async function createShare(
  ctx: Ctx,
  input: {
    title: string;
    description?: string | null;
    assetIds: string[];
    coverAssetId?: string | null;
    expiresAt?: string | null;
    allowDownload: boolean;
  },
) {
  requireCapability(ctx, "shares:create");
  const assets = await getAssetsByIds(ctx, input.assetIds);
  if (assets.length !== new Set(input.assetIds).size) {
    throw notFound("One or more media items no longer exist");
  }
  const id = newId();
  const publicId = makePublicId(12);
  const coverAssetId = input.coverAssetId ?? input.assetIds[0] ?? null;
  const [row] = await db
    .insert(share)
    .values({
      id,
      workspaceId: ctx.workspaceId,
      createdBy: ctx.userId,
      publicId,
      accessMode: "workspace",
      title: input.title,
      description: input.description ?? null,
      coverAssetId,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      allowDownload: input.allowDownload,
    })
    .returning();
  await db.insert(shareItem).values(
    input.assetIds.map((assetId, index) => ({
      shareId: id,
      assetId,
      position: index,
    })),
  );
  await logActivity(ctx, "share.created", "share", id, { title: input.title });
  return mapShareRow(ctx, {
    ...row!,
    creatorName: "Vous",
    itemCount: input.assetIds.length,
  });
}

export async function listShares(ctx: Ctx): Promise<ShareDto[]> {
  requireCapability(ctx, "media:read");
  const rows = await db
    .select({
      id: share.id,
      publicId: share.publicId,
      title: share.title,
      description: share.description,
      coverAssetId: share.coverAssetId,
      expiresAt: share.expiresAt,
      allowDownload: share.allowDownload,
      viewCount: share.viewCount,
      downloadCount: share.downloadCount,
      revokedAt: share.revokedAt,
      createdAt: share.createdAt,
      createdBy: share.createdBy,
      creatorName: user.name,
      itemCount: sql<number>`(select count(*)::int from ${shareItem} where ${shareItem.shareId} = ${share.id})`,
    })
    .from(share)
    .leftJoin(user, eq(user.id, share.createdBy))
    .where(eq(share.workspaceId, ctx.workspaceId))
    .orderBy(desc(share.createdAt));
  return Promise.all(rows.map((row) => mapShareRow(ctx, row)));
}

async function findShareRow(ctx: Ctx, publicId: string) {
  const [row] = await db
    .select({
      id: share.id,
      publicId: share.publicId,
      title: share.title,
      description: share.description,
      coverAssetId: share.coverAssetId,
      expiresAt: share.expiresAt,
      allowDownload: share.allowDownload,
      viewCount: share.viewCount,
      downloadCount: share.downloadCount,
      revokedAt: share.revokedAt,
      createdAt: share.createdAt,
      createdBy: share.createdBy,
      creatorName: user.name,
      itemCount: sql<number>`(select count(*)::int from ${shareItem} where ${shareItem.shareId} = ${share.id})`,
    })
    .from(share)
    .leftJoin(user, eq(user.id, share.createdBy))
    .where(and(eq(share.workspaceId, ctx.workspaceId), eq(share.publicId, publicId)))
    .limit(1);
  return row;
}

export async function getShareAccess(ctx: Ctx, publicId: string) {
  const row = await findShareRow(ctx, publicId);
  if (!row) throw notFound("Share not found");
  if (row.revokedAt) return { available: false as const, reason: "revoked" as const, shareId: row.id, assetIds: [] };
  if (row.expiresAt && row.expiresAt.getTime() < Date.now()) {
    return { available: false as const, reason: "expired" as const, shareId: row.id, assetIds: [] };
  }
  const items = await db
    .select({ assetId: shareItem.assetId })
    .from(shareItem)
    .where(eq(shareItem.shareId, row.id))
    .orderBy(shareItem.position);
  return {
    available: true as const,
    reason: null,
    shareId: row.id,
    allowDownload: row.allowDownload,
    assetIds: items.map((item) => item.assetId),
  };
}

export async function getSharePage(ctx: Ctx, publicId: string) {
  const row = await findShareRow(ctx, publicId);
  if (!row) throw notFound("Share not found");
  const dto = await mapShareRow(ctx, row);
  if (row.revokedAt) {
    return { share: dto, available: false, reason: "revoked" as const, assets: [] };
  }
  if (row.expiresAt && row.expiresAt.getTime() < Date.now()) {
    return { share: dto, available: false, reason: "expired" as const, assets: [] };
  }
  await db
    .update(share)
    .set({ viewCount: sql`${share.viewCount} + 1` })
    .where(eq(share.id, row.id));
  const items = await db
    .select({ assetId: shareItem.assetId })
    .from(shareItem)
    .where(eq(shareItem.shareId, row.id))
    .orderBy(shareItem.position);
  const assets = await getAssetsByIds(
    ctx,
    items.map((item) => item.assetId),
  );
  return {
    share: { ...dto, viewCount: dto.viewCount + 1 },
    available: true,
    reason: null,
    assets,
  };
}

export async function revokeShare(ctx: Ctx, shareId: string) {
  const [row] = await db
    .select()
    .from(share)
    .where(and(eq(share.id, shareId), eq(share.workspaceId, ctx.workspaceId)))
    .limit(1);
  if (!row) throw notFound("Share not found");
  if (row.createdBy !== ctx.userId && !can(ctx.role, "shares:manage_all")) {
    throw forbidden();
  }
  await db
    .update(share)
    .set({ revokedAt: new Date() })
    .where(eq(share.id, shareId));
  await logActivity(ctx, "share.revoked", "share", shareId, { title: row.title });
  return { ok: true };
}

export async function getShareDownload(ctx: Ctx, publicId: string) {
  const row = await findShareRow(ctx, publicId);
  if (!row) throw notFound("Share not found");
  if (row.revokedAt) throw forbidden("Share revoked");
  if (row.expiresAt && row.expiresAt.getTime() < Date.now()) {
    throw forbidden("Share expired");
  }
  if (!row.allowDownload) throw forbidden("Downloads are disabled");
  const items = await db
    .select({ assetId: shareItem.assetId })
    .from(shareItem)
    .where(eq(shareItem.shareId, row.id))
    .orderBy(shareItem.position);
  const assets = await db
    .select({
      id: asset.id,
      title: asset.title,
      originalFilename: asset.originalFilename,
      originalKey: asset.originalKey,
      mimeType: asset.mimeType,
    })
    .from(asset)
    .where(
      and(
        eq(asset.workspaceId, ctx.workspaceId),
        inArray(asset.id, items.map((item) => item.assetId)),
        isNull(asset.deletedAt),
      ),
    );
  const ordered = items
    .map((item) => assets.find((entry) => entry.id === item.assetId))
    .filter(Boolean) as typeof assets;
  return { share: row, assets: ordered };
}

export async function recordShareDownload(shareId: string) {
  await db
    .update(share)
    .set({ downloadCount: sql`${share.downloadCount} + 1` })
    .where(eq(share.id, shareId));
}

export async function getShareById(ctx: Ctx, shareId: string) {
  const row = await findShareRow(ctx, shareId);
  if (!row) throw notFound("Share not found");
  return mapShareRow(ctx, row);
}
