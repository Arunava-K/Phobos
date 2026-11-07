import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db, asset, folder } from "@phobos/db";
import type { FolderDto } from "@phobos/core";
import { badRequest, notFound } from "./errors";
import { newId } from "./ids";
import type { Ctx } from "./scope";
import { requireCapability } from "./scope";
import { logActivity } from "./activity";

export async function listFolders(ctx: Ctx): Promise<FolderDto[]> {
  const rows = await db
    .select({
      id: folder.id,
      parentId: folder.parentId,
      name: folder.name,
      position: folder.position,
      createdAt: folder.createdAt,
      assetCount: sql<number>`(
        select count(*)::int from ${asset}
        where ${asset.folderId} = ${folder.id}
          and ${asset.deletedAt} is null
      )`,
    })
    .from(folder)
    .where(eq(folder.workspaceId, ctx.workspaceId))
    .orderBy(asc(folder.position), asc(folder.name));

  const byId = new Map<string, FolderDto>();
  for (const row of rows) {
    byId.set(row.id, {
      id: row.id,
      parentId: row.parentId,
      name: row.name,
      position: row.position,
      assetCount: Number(row.assetCount),
      children: [],
    });
  }
  const roots: FolderDto[] = [];
  for (const node of byId.values()) {
    if (node.parentId && byId.has(node.parentId)) {
      byId.get(node.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

export async function getFolder(ctx: Ctx, folderId: string) {
  const [row] = await db
    .select()
    .from(folder)
    .where(and(eq(folder.id, folderId), eq(folder.workspaceId, ctx.workspaceId)))
    .limit(1);
  if (!row) throw notFound("Folder not found");
  return row;
}

export async function createFolder(
  ctx: Ctx,
  input: { name: string; parentId?: string | null },
) {
  requireCapability(ctx, "media:edit");
  if (input.parentId) await getFolder(ctx, input.parentId);
  const [max] = await db
    .select({ position: sql<number>`coalesce(max(${folder.position}), 0)::int` })
    .from(folder)
    .where(eq(folder.workspaceId, ctx.workspaceId));
  const [row] = await db
    .insert(folder)
    .values({
      id: newId(),
      workspaceId: ctx.workspaceId,
      parentId: input.parentId ?? null,
      name: input.name,
      position: Number(max?.position ?? 0) + 1,
      createdBy: ctx.userId,
    })
    .returning();
  await logActivity(ctx, "folder.created", "folder", row!.id, { name: row!.name });
  return row!;
}

async function isDescendant(ctx: Ctx, folderId: string, candidateParentId: string) {
  let current: string | null = candidateParentId;
  const seen = new Set<string>();
  while (current) {
    if (current === folderId) return true;
    if (seen.has(current)) return false;
    seen.add(current);
    const [row] = await db
      .select({ parentId: folder.parentId })
      .from(folder)
      .where(and(eq(folder.id, current), eq(folder.workspaceId, ctx.workspaceId)))
      .limit(1);
    current = row?.parentId ?? null;
  }
  return false;
}

export async function updateFolder(
  ctx: Ctx,
  folderId: string,
  input: { name?: string; parentId?: string | null; position?: number },
) {
  requireCapability(ctx, "media:edit");
  await getFolder(ctx, folderId);
  if (input.parentId !== undefined) {
    if (input.parentId === folderId) throw badRequest("A folder cannot contain itself");
    if (input.parentId) {
      await getFolder(ctx, input.parentId);
      if (await isDescendant(ctx, folderId, input.parentId)) {
        throw badRequest("Cannot move a folder into its own descendant");
      }
    }
  }
  const [row] = await db
    .update(folder)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.parentId !== undefined ? { parentId: input.parentId } : {}),
      ...(input.position !== undefined ? { position: input.position } : {}),
    })
    .where(and(eq(folder.id, folderId), eq(folder.workspaceId, ctx.workspaceId)))
    .returning();
  if (!row) throw notFound("Folder not found");
  await logActivity(ctx, "folder.updated", "folder", row.id);
  return row;
}

export async function deleteFolder(ctx: Ctx, folderId: string) {
  requireCapability(ctx, "media:edit");
  await getFolder(ctx, folderId);
  await db
    .update(asset)
    .set({ folderId: null })
    .where(and(eq(asset.folderId, folderId), eq(asset.workspaceId, ctx.workspaceId)));
  await db
    .delete(folder)
    .where(and(eq(folder.id, folderId), eq(folder.workspaceId, ctx.workspaceId)));
  await logActivity(ctx, "folder.deleted", "folder", folderId);
}
