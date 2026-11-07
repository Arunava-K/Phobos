import { and, eq, isNull, sql } from "drizzle-orm";
import {
  db,
  asset,
  assetRendition,
  membership,
  user,
  workspace,
} from "@phobos/db";
import {
  assertRole,
  can,
  type Capability,
  type MeResponse,
  type Role,
  type WorkspaceSummary,
} from "@phobos/core";
import { forbidden, notFound } from "./errors";
import { logActivity } from "./activity";
import type { Ctx } from "./scope";
import { requireCapability } from "./scope";

async function usedBytes(workspaceId: string): Promise<number> {
  const [assetSum] = await db
    .select({ total: sql<string>`coalesce(sum(${asset.sizeBytes}), 0)` })
    .from(asset)
    .where(and(eq(asset.workspaceId, workspaceId), isNull(asset.deletedAt)));
  const [renditionSum] = await db
    .select({ total: sql<string>`coalesce(sum(${assetRendition.sizeBytes}), 0)` })
    .from(assetRendition)
    .innerJoin(asset, eq(asset.id, assetRendition.assetId))
    .where(and(eq(asset.workspaceId, workspaceId), isNull(asset.deletedAt)));
  return Number(assetSum?.total ?? 0) + Number(renditionSum?.total ?? 0);
}

export async function getWorkspaceSummary(workspaceId: string): Promise<WorkspaceSummary> {
  const [row] = await db
    .select()
    .from(workspace)
    .where(eq(workspace.id, workspaceId))
    .limit(1);
  if (!row) throw notFound("Workspace not found");
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    logo: row.logo,
    accent: row.accent,
    locale: row.locale,
    quotaBytes: Number(row.quotaBytes),
    usedBytes: await usedBytes(row.id),
  };
}

export async function getMe(userId: string): Promise<MeResponse> {
  const [row] = await db
    .select({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
      },
      workspaceId: workspace.id,
      role: membership.role,
    })
    .from(membership)
    .innerJoin(workspace, eq(workspace.id, membership.workspaceId))
    .innerJoin(user, eq(user.id, membership.userId))
    .where(and(eq(membership.userId, userId), eq(membership.status, "active")))
    .limit(1);

  if (!row) throw forbidden("No active workspace membership");

  const role: Role = assertRole(row.role);
  const summary = await getWorkspaceSummary(row.workspaceId);
  const capabilities: Capability[] = (
    [
      "workspace:manage",
      "members:manage",
      "media:read",
      "media:download",
      "media:upload",
      "media:edit",
      "media:delete_own",
      "media:delete_any",
      "media:restore",
      "shares:create",
      "shares:manage_all",
      "ai:manage",
      "audit:read",
    ] as Capability[]
  ).filter((capability) => can(role, capability));

  return {
    user: row.user,
    workspace: summary,
    role,
    capabilities,
  };
}

export async function getMembershipRole(userId: string, workspaceId: string) {
  const [row] = await db
    .select({ role: membership.role })
    .from(membership)
    .where(
      and(
        eq(membership.userId, userId),
        eq(membership.workspaceId, workspaceId),
        eq(membership.status, "active"),
      ),
    )
    .limit(1);
  return row ? assertRole(row.role) : null;
}

export async function updateWorkspace(
  ctx: Ctx,
  input: { name?: string; accent?: string; locale?: string; logo?: string | null },
) {
  requireCapability(ctx, "workspace:manage");
  const [row] = await db
    .update(workspace)
    .set({
      ...(input.name ? { name: input.name } : {}),
      ...(input.accent ? { accent: input.accent } : {}),
      ...(input.locale ? { locale: input.locale } : {}),
      ...(input.logo !== undefined ? { logo: input.logo } : {}),
    })
    .where(eq(workspace.id, ctx.workspaceId))
    .returning();
  if (!row) throw notFound("Workspace not found");
  await logActivity(ctx, "workspace.updated", "workspace", row.id);
  return getWorkspaceSummary(row.id);
}

export async function getStorageStats(ctx: Ctx) {
  const [assetCount] = await db
    .select({
      count: sql<number>`count(*)::int`,
      bytes: sql<string>`coalesce(sum(${asset.sizeBytes}), 0)`,
    })
    .from(asset)
    .where(and(eq(asset.workspaceId, ctx.workspaceId), isNull(asset.deletedAt)));
  const [renditionCount] = await db
    .select({
      bytes: sql<string>`coalesce(sum(${assetRendition.sizeBytes}), 0)`,
    })
    .from(assetRendition)
    .innerJoin(asset, eq(asset.id, assetRendition.assetId))
    .where(and(eq(asset.workspaceId, ctx.workspaceId), isNull(asset.deletedAt)));
  const summary = await getWorkspaceSummary(ctx.workspaceId);
  return {
    assetCount: Number(assetCount?.count ?? 0),
    originalBytes: Number(assetCount?.bytes ?? 0),
    renditionBytes: Number(renditionCount?.bytes ?? 0),
    usedBytes: summary.usedBytes,
    quotaBytes: summary.quotaBytes,
  };
}
