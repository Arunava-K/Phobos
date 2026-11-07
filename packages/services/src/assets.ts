import {
  and,
  asc,
  desc,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  or,
  sql,
} from "drizzle-orm";
import {
  db,
  asset,
  assetRendition,
  assetTag,
  favorite,
  folder,
  tag,
  user,
} from "@phobos/db";
import type { AssetDto, AssetQuery, AssetStatus, AiStatus, AssetKind, TagDto } from "@phobos/core";
import { can } from "@phobos/core";
import { forbidden, notFound } from "./errors";
import { getStorage } from "@phobos/storage";
import { logActivity } from "./activity";
import type { Ctx } from "./scope";
import { requireCapability } from "./scope";
import { getFolder } from "./folders";
import { setAssetTags } from "./tags";

interface AssetRow {
  id: string;
  kind: string;
  status: string;
  aiStatus: string;
  title: string;
  description: string | null;
  credit: string | null;
  locationName: string | null;
  lat: number | null;
  lng: number | null;
  capturedAt: Date | null;
  createdAt: Date;
  mimeType: string;
  originalFilename: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationMs: number | null;
  thumbhash: string | null;
  folderId: string | null;
  uploadedBy: string;
  deletedAt: Date | null;
  folderName: string | null;
  uploaderName: string | null;
  originalKey: string;
}

async function mapAssets(ctx: Ctx, rows: AssetRow[]): Promise<AssetDto[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.id);
  const [tagRows, favoriteRows, renditionRows] = await Promise.all([
    db
      .select({
        assetId: assetTag.assetId,
        id: tag.id,
        name: tag.name,
        slug: tag.slug,
        color: tag.color,
        source: assetTag.source,
      })
      .from(assetTag)
      .innerJoin(tag, eq(tag.id, assetTag.tagId))
      .where(inArray(assetTag.assetId, ids)),
    db
      .select({ assetId: favorite.assetId })
      .from(favorite)
      .where(and(eq(favorite.userId, ctx.userId), inArray(favorite.assetId, ids))),
    db
      .select({ assetId: assetRendition.assetId, variant: assetRendition.variant })
      .from(assetRendition)
      .where(inArray(assetRendition.assetId, ids)),
  ]);

  const tagsByAsset = new Map<string, TagDto[]>();
  for (const row of tagRows) {
    const list = tagsByAsset.get(row.assetId) ?? [];
    list.push({
      id: row.id,
      name: row.name,
      slug: row.slug,
      color: row.color,
      source: row.source as TagDto["source"],
    });
    tagsByAsset.set(row.assetId, list);
  }
  const favorites = new Set(favoriteRows.map((row) => row.assetId));
  const variantsByAsset = new Map<string, Set<string>>();
  for (const row of renditionRows) {
    const set = variantsByAsset.get(row.assetId) ?? new Set<string>();
    set.add(row.variant);
    variantsByAsset.set(row.assetId, set);
  }

  return rows.map((row) => ({
    id: row.id,
    kind: row.kind as AssetKind,
    status: row.status as AssetStatus,
    aiStatus: row.aiStatus as AiStatus,
    title: row.title,
    description: row.description,
    credit: row.credit,
    locationName: row.locationName,
    lat: row.lat,
    lng: row.lng,
    capturedAt: row.capturedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    mimeType: row.mimeType,
    originalFilename: row.originalFilename,
    sizeBytes: Number(row.sizeBytes),
    width: row.width,
    height: row.height,
    durationMs: row.durationMs,
    thumbhash: row.thumbhash,
    folderId: row.folderId,
    folderName: row.folderName,
    uploadedBy: row.uploadedBy,
    uploaderName: row.uploaderName ?? "Inconnu",
    favorite: favorites.has(row.id),
    tags: tagsByAsset.get(row.id) ?? [],
    variants: {
      thumb: variantsByAsset.get(row.id)?.has("thumb") ?? false,
      preview: variantsByAsset.get(row.id)?.has("preview") ?? false,
      poster: variantsByAsset.get(row.id)?.has("poster") ?? false,
    },
  }));
}

function baseSelect() {
  return db
    .select({
      id: asset.id,
      kind: asset.kind,
      status: asset.status,
      aiStatus: asset.aiStatus,
      title: asset.title,
      description: asset.description,
      credit: asset.credit,
      locationName: asset.locationName,
      lat: asset.lat,
      lng: asset.lng,
      capturedAt: asset.capturedAt,
      createdAt: asset.createdAt,
      mimeType: asset.mimeType,
      originalFilename: asset.originalFilename,
      sizeBytes: asset.sizeBytes,
      width: asset.width,
      height: asset.height,
      durationMs: asset.durationMs,
      thumbhash: asset.thumbhash,
      folderId: asset.folderId,
      uploadedBy: asset.uploadedBy,
      deletedAt: asset.deletedAt,
      originalKey: asset.originalKey,
      folderName: folder.name,
      uploaderName: user.name,
    })
    .from(asset)
    .leftJoin(folder, eq(folder.id, asset.folderId))
    .leftJoin(user, eq(user.id, asset.uploadedBy));
}

function filterConditions(ctx: Ctx, query: AssetQuery) {
  const conditions = [eq(asset.workspaceId, ctx.workspaceId)];
  if (query.trash === "true") {
    conditions.push(isNotNull(asset.deletedAt));
  } else {
    conditions.push(isNull(asset.deletedAt));
  }
  if (query.folderId) conditions.push(eq(asset.folderId, query.folderId));
  if (query.type) conditions.push(eq(asset.kind, query.type));
  if (query.uploader) conditions.push(eq(asset.uploadedBy, query.uploader));
  if (query.place) conditions.push(ilike(asset.locationName, `%${query.place}%`));
  if (query.year) {
    conditions.push(
      sql`extract(year from coalesce(${asset.capturedAt}, ${asset.createdAt})) = ${query.year}`,
    );
  }
  if (query.favorite === "true") {
    conditions.push(
      sql`exists (select 1 from ${favorite} f where f.asset_id = ${asset.id} and f.user_id = ${ctx.userId})`,
    );
  }
  if (query.tag) {
    conditions.push(
      sql`exists (
        select 1 from ${assetTag} at
        inner join ${tag} t on t.id = at.tag_id
        where at.asset_id = ${asset.id}
          and t.workspace_id = ${ctx.workspaceId}
          and t.slug = ${query.tag}
      )`,
    );
  }
  if (query.q) {
    const like = `%${query.q}%`;
    conditions.push(
      or(
        sql`"asset"."search_vector" @@ websearch_to_tsquery('simple', ${query.q})`,
        ilike(asset.title, like),
        ilike(asset.description, like),
        ilike(asset.locationName, like),
        ilike(asset.originalFilename, like),
        ilike(asset.credit, like),
        sql`exists (
          select 1 from ${assetTag} at
          inner join ${tag} t on t.id = at.tag_id
          where at.asset_id = ${asset.id}
            and t.workspace_id = ${ctx.workspaceId}
            and t.name ilike ${like}
        )`,
      )!,
    );
  }
  return and(...conditions)!;
}

function orderBy(query: AssetQuery) {
  switch (query.sort) {
    case "oldest":
      return [asc(asset.createdAt)];
    case "captured":
      return [sql`${asset.capturedAt} desc nulls last`, desc(asset.createdAt)];
    case "name":
      return [asc(asset.title)];
    case "size":
      return [desc(asset.sizeBytes)];
    default:
      return [desc(asset.createdAt)];
  }
}

export async function listAssets(ctx: Ctx, query: AssetQuery) {
  requireCapability(ctx, "media:read");
  const offset = Number(query.cursor ?? 0) || 0;
  const where = filterConditions(ctx, query);
  const [rows, countRows] = await Promise.all([
    baseSelect()
      .where(where)
      .orderBy(...orderBy(query))
      .limit(query.limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(asset)
      .where(where),
  ]);
  const total = Number(countRows[0]?.count ?? 0);
  const items = await mapAssets(ctx, rows);
  return {
    items,
    total,
    nextCursor: offset + rows.length < total ? String(offset + rows.length) : null,
  };
}

export async function getAsset(ctx: Ctx, assetId: string): Promise<AssetDto> {
  requireCapability(ctx, "media:read");
  const rows = await baseSelect()
    .where(and(eq(asset.id, assetId), eq(asset.workspaceId, ctx.workspaceId)))
    .limit(1);
  if (!rows[0]) throw notFound("Asset not found");
  const [dto] = await mapAssets(ctx, rows);
  return dto!;
}

export async function getAssetsByIds(
  ctx: Ctx,
  assetIds: string[],
  options: { includeTrashed?: boolean } = {},
): Promise<AssetDto[]> {
  if (assetIds.length === 0) return [];
  const rows = await baseSelect().where(
    and(
      eq(asset.workspaceId, ctx.workspaceId),
      inArray(asset.id, assetIds),
      options.includeTrashed ? undefined : isNull(asset.deletedAt),
    ),
  );
  const order = new Map(assetIds.map((id, index) => [id, index]));
  const mapped = await mapAssets(ctx, rows);
  return mapped.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
}

export async function getAssetRow(ctx: Ctx, assetId: string) {
  const [row] = await db
    .select()
    .from(asset)
    .where(and(eq(asset.id, assetId), eq(asset.workspaceId, ctx.workspaceId)))
    .limit(1);
  if (!row) throw notFound("Asset not found");
  return row;
}

export async function updateAsset(
  ctx: Ctx,
  assetId: string,
  input: {
    title?: string;
    description?: string | null;
    credit?: string | null;
    locationName?: string | null;
    lat?: number | null;
    lng?: number | null;
    capturedAt?: string | null;
    folderId?: string | null;
    tags?: string[];
  },
) {
  requireCapability(ctx, "media:edit");
  const existing = await getAssetRow(ctx, assetId);
  if (input.folderId) await getFolder(ctx, input.folderId);
  await db
    .update(asset)
    .set({
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.credit !== undefined ? { credit: input.credit } : {}),
      ...(input.locationName !== undefined ? { locationName: input.locationName } : {}),
      ...(input.lat !== undefined ? { lat: input.lat } : {}),
      ...(input.lng !== undefined ? { lng: input.lng } : {}),
      ...(input.capturedAt !== undefined
        ? { capturedAt: input.capturedAt ? new Date(input.capturedAt) : null }
        : {}),
      ...(input.folderId !== undefined ? { folderId: input.folderId } : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(asset.id, assetId), eq(asset.workspaceId, ctx.workspaceId)));
  if (input.tags) await setAssetTags(ctx, assetId, input.tags, "manual");
  await logActivity(ctx, "asset.updated", "asset", assetId, { title: existing.title });
  return getAsset(ctx, assetId);
}

export async function toggleFavorite(ctx: Ctx, assetId: string) {
  requireCapability(ctx, "media:read");
  await getAssetRow(ctx, assetId);
  const [existing] = await db
    .select()
    .from(favorite)
    .where(and(eq(favorite.userId, ctx.userId), eq(favorite.assetId, assetId)))
    .limit(1);
  if (existing) {
    await db
      .delete(favorite)
      .where(and(eq(favorite.userId, ctx.userId), eq(favorite.assetId, assetId)));
    return { favorite: false };
  }
  await db.insert(favorite).values({ userId: ctx.userId, assetId });
  return { favorite: true };
}

export async function softDeleteAsset(ctx: Ctx, assetId: string) {
  const existing = await getAssetRow(ctx, assetId);
  const allowed =
    can(ctx.role, "media:delete_any") ||
    (can(ctx.role, "media:delete_own") && existing.uploadedBy === ctx.userId);
  if (!allowed) throw forbidden();
  await db
    .update(asset)
    .set({ status: "trashed", deletedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(asset.id, assetId), eq(asset.workspaceId, ctx.workspaceId)));
  await logActivity(ctx, "asset.trashed", "asset", assetId, { title: existing.title });
  return { ok: true };
}

export async function restoreAsset(ctx: Ctx, assetId: string) {
  requireCapability(ctx, "media:restore");
  const existing = await getAssetRow(ctx, assetId);
  if (!existing.deletedAt) return { ok: true };
  await db
    .update(asset)
    .set({ status: "ready", deletedAt: null, updatedAt: new Date() })
    .where(and(eq(asset.id, assetId), eq(asset.workspaceId, ctx.workspaceId)));
  await logActivity(ctx, "asset.restored", "asset", assetId, { title: existing.title });
  return { ok: true };
}

export async function getAssetFile(
  ctx: Ctx,
  assetId: string,
  variant: "original" | "thumb" | "preview" | "poster" | "video",
) {
  requireCapability(ctx, "media:download");
  const existing = await getAssetRow(ctx, assetId);
  if (variant === "original") {
    return {
      key: existing.originalKey,
      mimeType: existing.mimeType,
      filename: existing.originalFilename,
      size: Number(existing.sizeBytes),
    };
  }
  const [rendition] = await db
    .select()
    .from(assetRendition)
    .where(
      and(eq(assetRendition.assetId, assetId), eq(assetRendition.variant, variant)),
    )
    .limit(1);
  if (!rendition) throw notFound("Rendition not found");
  return {
    key: rendition.key,
    mimeType: rendition.format === "mp4" ? "video/mp4" : "image/webp",
    filename: `${existing.title}.${rendition.format}`,
    size: Number(rendition.sizeBytes),
  };
}

export async function purgeTrash(days = 30) {
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const rows = await db
    .select({
      id: asset.id,
      originalKey: asset.originalKey,
      workspaceId: asset.workspaceId,
    })
    .from(asset)
    .where(and(isNotNull(asset.deletedAt), sql`${asset.deletedAt} < ${cutoff}`));
  if (rows.length === 0) return 0;
  const storage = getStorage();
  const ids = rows.map((row) => row.id);
  const renditions = await db
    .select({ key: assetRendition.key })
    .from(assetRendition)
    .where(inArray(assetRendition.assetId, ids));
  await Promise.all(
    [
      ...rows.map((row) => row.originalKey),
      ...renditions.map((row) => row.key),
    ].map((key) => storage.delete(key).catch(() => undefined)),
  );
  await db.delete(asset).where(inArray(asset.id, ids));
  return rows.length;
}

export async function getFilterOptions(ctx: Ctx) {
  const [places, years] = await Promise.all([
    db
      .selectDistinct({ place: asset.locationName })
      .from(asset)
      .where(
        and(
          eq(asset.workspaceId, ctx.workspaceId),
          isNull(asset.deletedAt),
          isNotNull(asset.locationName),
        ),
      )
      .orderBy(asc(asset.locationName)),
    db
      .selectDistinct({
        year: sql<number>`extract(year from coalesce(${asset.capturedAt}, ${asset.createdAt}))::int`,
      })
      .from(asset)
      .where(and(eq(asset.workspaceId, ctx.workspaceId), isNull(asset.deletedAt)))
      .orderBy(sql`1 desc`),
  ]);
  return {
    places: places.map((row) => row.place).filter(Boolean) as string[],
    years: years.map((row) => Number(row.year)).filter((year) => Number.isFinite(year)),
  };
}
