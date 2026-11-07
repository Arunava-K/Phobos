import { desc, eq } from "drizzle-orm";
import { db, activityEvent, user } from "@phobos/db";
import { newId } from "./ids";
import type { Ctx } from "./scope";

export async function logActivity(
  ctx: Ctx,
  action: string,
  targetType?: string,
  targetId?: string,
  metadata?: Record<string, unknown>,
) {
  await db.insert(activityEvent).values({
    id: newId(),
    workspaceId: ctx.workspaceId,
    actorId: ctx.userId,
    action,
    targetType: targetType ?? null,
    targetId: targetId ?? null,
    metadata: metadata ?? null,
  });
}

export async function listActivity(ctx: Ctx, limit = 100) {
  const rows = await db
    .select({
      id: activityEvent.id,
      action: activityEvent.action,
      targetType: activityEvent.targetType,
      targetId: activityEvent.targetId,
      metadata: activityEvent.metadata,
      createdAt: activityEvent.createdAt,
      actorName: user.name,
      actorEmail: user.email,
    })
    .from(activityEvent)
    .leftJoin(user, eq(user.id, activityEvent.actorId))
    .where(eq(activityEvent.workspaceId, ctx.workspaceId))
    .orderBy(desc(activityEvent.createdAt))
    .limit(limit);
  return rows;
}
