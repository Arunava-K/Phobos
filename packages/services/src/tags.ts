import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import {
  db,
  asset,
  assetTag,
  tag,
  tagSuggestion,
  taxonomyLabel,
  workspace,
  user,
} from "@phobos/db";
import {
  DEFAULT_TAXONOMY,
  slugify,
  type TagDto,
  type TaxonomySeed,
} from "@phobos/core";
import { badRequest, notFound } from "./errors";
import { newId } from "./ids";
import type { Ctx } from "./scope";
import { requireCapability } from "./scope";
import { logActivity } from "./activity";
import { enqueueAi } from "@phobos/jobs";

export async function listTags(ctx: Ctx): Promise<TagDto[]> {
  const rows = await db
    .select({
      id: tag.id,
      name: tag.name,
      slug: tag.slug,
      color: tag.color,
      assetCount: sql<number>`count(${assetTag.assetId})::int`,
    })
    .from(tag)
    .leftJoin(assetTag, eq(assetTag.tagId, tag.id))
    .leftJoin(asset, and(eq(asset.id, assetTag.assetId), sql`${asset.deletedAt} is null`))
    .where(eq(tag.workspaceId, ctx.workspaceId))
    .groupBy(tag.id, tag.name, tag.slug, tag.color)
    .orderBy(desc(sql`count(${assetTag.assetId})`), asc(tag.name));
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    color: row.color,
    assetCount: Number(row.assetCount),
  }));
}

export async function createTag(
  ctx: Ctx,
  input: { name: string; color?: string },
) {
  requireCapability(ctx, "media:edit");
  const tagRow = await ensureTag(ctx, input.name);
  if (input.color) {
    await db.update(tag).set({ color: input.color }).where(eq(tag.id, tagRow.id));
  }
  return { ...tagRow, color: input.color ?? tagRow.color };
}

export async function ensureTag(ctx: Ctx, name: string, source: "manual" | "ai" | "import" = "manual") {
  const trimmed = name.trim();
  if (!trimmed) throw badRequest("Tag name is required");
  const slug = slugify(trimmed) || trimmed.toLowerCase();
  const [existing] = await db
    .select()
    .from(tag)
    .where(and(eq(tag.workspaceId, ctx.workspaceId), eq(tag.slug, slug)))
    .limit(1);
  if (existing) return { ...existing, source };
  const [created] = await db
    .insert(tag)
    .values({
      id: newId(),
      workspaceId: ctx.workspaceId,
      name: trimmed,
      slug,
    })
    .returning();
  return { ...created!, source };
}

export async function setAssetTags(
  ctx: Ctx,
  assetId: string,
  names: string[],
  source: "manual" | "ai" | "import" = "manual",
) {
  const [existingAsset] = await db
    .select({ id: asset.id })
    .from(asset)
    .where(and(eq(asset.id, assetId), eq(asset.workspaceId, ctx.workspaceId)))
    .limit(1);
  if (!existingAsset) throw notFound("Asset not found");
  const unique = [...new Set(names.map((name) => name.trim()).filter(Boolean))];
  const tags = await Promise.all(unique.map((name) => ensureTag(ctx, name, source)));
  await db.delete(assetTag).where(eq(assetTag.assetId, assetId));
  if (tags.length > 0) {
    await db.insert(assetTag).values(
      tags.map((item) => ({
        assetId,
        tagId: item.id,
        source,
      })),
    );
  }
  return tags;
}

export async function addTagsToAssets(ctx: Ctx, assetIds: string[], names: string[]) {
  requireCapability(ctx, "media:edit");
  const existing = await db
    .select({ id: asset.id })
    .from(asset)
    .where(
      and(
        eq(asset.workspaceId, ctx.workspaceId),
        inArray(asset.id, assetIds),
        sql`${asset.deletedAt} is null`,
      ),
    );
  if (existing.length !== assetIds.length) throw notFound("One or more assets not found");
  const tags = await Promise.all(
    [...new Set(names.map((name) => name.trim()).filter(Boolean))].map((name) =>
      ensureTag(ctx, name, "manual"),
    ),
  );
  if (tags.length > 0) {
    await db
      .insert(assetTag)
      .values(
        assetIds.flatMap((assetId) =>
          tags.map((tagRow) => ({
            assetId,
            tagId: tagRow.id,
            source: "manual" as const,
          })),
        ),
      )
      .onConflictDoNothing();
  }
  return { count: assetIds.length, tags: tags.map((tagRow) => tagRow.name) };
}

export async function listSuggestions(ctx: Ctx, limit = 100) {
  const [ws] = await db
    .select({ locale: workspace.locale })
    .from(workspace)
    .where(eq(workspace.id, ctx.workspaceId))
    .limit(1);
  const rows = await db
    .select({
      id: tagSuggestion.id,
      assetId: tagSuggestion.assetId,
      labelKey: tagSuggestion.labelKey,
      confidence: tagSuggestion.confidence,
      source: tagSuggestion.source,
      model: tagSuggestion.model,
      status: tagSuggestion.status,
      createdAt: tagSuggestion.createdAt,
      assetTitle: asset.title,
      assetKind: asset.kind,
      assetThumbhash: asset.thumbhash,
      labelFr: taxonomyLabel.labelFr,
      labelEn: taxonomyLabel.labelEn,
      category: taxonomyLabel.category,
    })
    .from(tagSuggestion)
    .innerJoin(asset, eq(asset.id, tagSuggestion.assetId))
    .leftJoin(
      taxonomyLabel,
      and(
        eq(taxonomyLabel.workspaceId, tagSuggestion.workspaceId),
        eq(taxonomyLabel.key, tagSuggestion.labelKey),
      ),
    )
    .where(
      and(
        eq(tagSuggestion.workspaceId, ctx.workspaceId),
        eq(tagSuggestion.status, "pending"),
        sql`${asset.deletedAt} is null`,
      ),
    )
    .orderBy(desc(tagSuggestion.confidence), desc(tagSuggestion.createdAt))
    .limit(limit);

  return rows.map((row) => ({
    id: row.id,
    assetId: row.assetId,
    labelKey: row.labelKey,
    label: (ws?.locale === "en" ? row.labelEn : row.labelFr) ?? row.labelKey,
    confidence: row.confidence,
    source: row.source,
    model: row.model,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    assetTitle: row.assetTitle,
    assetKind: row.assetKind,
    assetThumbhash: row.assetThumbhash,
    category: row.category,
  }));
}

export async function listAssetSuggestions(ctx: Ctx, assetId: string) {
  const [ws] = await db
    .select({ locale: workspace.locale })
    .from(workspace)
    .where(eq(workspace.id, ctx.workspaceId))
    .limit(1);
  const rows = await db
    .select({
      id: tagSuggestion.id,
      labelKey: tagSuggestion.labelKey,
      confidence: tagSuggestion.confidence,
      source: tagSuggestion.source,
      model: tagSuggestion.model,
      status: tagSuggestion.status,
      createdAt: tagSuggestion.createdAt,
      labelFr: taxonomyLabel.labelFr,
      labelEn: taxonomyLabel.labelEn,
      category: taxonomyLabel.category,
    })
    .from(tagSuggestion)
    .leftJoin(
      taxonomyLabel,
      and(
        eq(taxonomyLabel.workspaceId, tagSuggestion.workspaceId),
        eq(taxonomyLabel.key, tagSuggestion.labelKey),
      ),
    )
    .where(
      and(
        eq(tagSuggestion.workspaceId, ctx.workspaceId),
        eq(tagSuggestion.assetId, assetId),
        eq(tagSuggestion.status, "pending"),
      ),
    )
    .orderBy(desc(tagSuggestion.confidence));
  return rows.map((row) => ({
    id: row.id,
    assetId,
    labelKey: row.labelKey,
    label: (ws?.locale === "en" ? row.labelEn : row.labelFr) ?? row.labelKey,
    confidence: row.confidence,
    source: row.source,
    model: row.model,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    category: row.category,
  }));
}

export async function pendingSuggestionCount(ctx: Ctx) {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(tagSuggestion)
    .innerJoin(asset, eq(asset.id, tagSuggestion.assetId))
    .where(
      and(
        eq(tagSuggestion.workspaceId, ctx.workspaceId),
        eq(tagSuggestion.status, "pending"),
        sql`${asset.deletedAt} is null`,
      ),
    );
  return Number(row?.count ?? 0);
}

export async function decideSuggestion(
  ctx: Ctx,
  suggestionId: string,
  decision: "accept" | "reject",
) {
  requireCapability(ctx, "media:edit");
  const [row] = await db
    .select()
    .from(tagSuggestion)
    .where(
      and(
        eq(tagSuggestion.id, suggestionId),
        eq(tagSuggestion.workspaceId, ctx.workspaceId),
      ),
    )
    .limit(1);
  if (!row) throw notFound("Suggestion not found");
  if (row.status !== "pending") return { ok: true };

  if (decision === "accept") {
    const [label] = await db
      .select()
      .from(taxonomyLabel)
      .where(
        and(
          eq(taxonomyLabel.workspaceId, ctx.workspaceId),
          eq(taxonomyLabel.key, row.labelKey),
        ),
      )
      .limit(1);
    const [ws] = await db
      .select({ locale: workspace.locale })
      .from(workspace)
      .where(eq(workspace.id, ctx.workspaceId))
      .limit(1);
    const name =
      (ws?.locale === "en" ? label?.labelEn : label?.labelFr) ??
      label?.labelFr ??
      row.labelKey;
    const tagRow = await ensureTag(ctx, name, "ai");
    await db
      .insert(assetTag)
      .values({
        assetId: row.assetId,
        tagId: tagRow.id,
        source: "ai",
        confidence: row.confidence,
      })
      .onConflictDoNothing();
  }

  await db
    .update(tagSuggestion)
    .set({
      status: decision === "accept" ? "accepted" : "rejected",
      reviewedBy: ctx.userId,
      reviewedAt: new Date(),
    })
    .where(eq(tagSuggestion.id, suggestionId));
  await logActivity(ctx, `ai.suggestion.${decision}`, "asset", row.assetId, {
    labelKey: row.labelKey,
  });
  return { ok: true };
}

export async function bulkDecideSuggestions(
  ctx: Ctx,
  suggestionIds: string[],
  decision: "accept" | "reject",
) {
  requireCapability(ctx, "media:edit");
  for (const id of suggestionIds) {
    await decideSuggestion(ctx, id, decision);
  }
  return { ok: true, count: suggestionIds.length };
}

export async function getAiSettings(ctx: Ctx) {
  const [ws] = await db
    .select({
      enabled: workspace.aiEnabled,
      provider: workspace.aiProvider,
      minConfidence: workspace.aiMinConfidence,
      autoApplyThreshold: workspace.aiAutoApplyThreshold,
      locale: workspace.locale,
    })
    .from(workspace)
    .where(eq(workspace.id, ctx.workspaceId))
    .limit(1);
  if (!ws) throw notFound("Workspace not found");
  const taxonomy = await db
    .select()
    .from(taxonomyLabel)
    .where(eq(taxonomyLabel.workspaceId, ctx.workspaceId))
    .orderBy(asc(taxonomyLabel.category), asc(taxonomyLabel.labelFr));
  return {
    ...ws,
    taxonomy: taxonomy.map((row) => ({
      id: row.id,
      key: row.key,
      labelFr: row.labelFr,
      labelEn: row.labelEn,
      promptEn: row.promptEn,
      category: row.category,
      threshold: row.threshold,
      active: row.active,
    })),
  };
}

export async function updateAiSettings(
  ctx: Ctx,
  input: {
    enabled?: boolean;
    provider?: string;
    minConfidence?: number;
    autoApplyThreshold?: number | null;
  },
) {
  requireCapability(ctx, "ai:manage");
  await db
    .update(workspace)
    .set({
      ...(input.enabled !== undefined ? { aiEnabled: input.enabled } : {}),
      ...(input.provider !== undefined ? { aiProvider: input.provider } : {}),
      ...(input.minConfidence !== undefined
        ? { aiMinConfidence: input.minConfidence }
        : {}),
      ...(input.autoApplyThreshold !== undefined
        ? { aiAutoApplyThreshold: input.autoApplyThreshold }
        : {}),
    })
    .where(eq(workspace.id, ctx.workspaceId));
  await logActivity(ctx, "ai.settings.updated", "workspace", ctx.workspaceId);
  return getAiSettings(ctx);
}

export async function upsertTaxonomyLabel(
  ctx: Ctx,
  input: TaxonomySeed & { active?: boolean },
) {
  requireCapability(ctx, "ai:manage");
  const [existing] = await db
    .select()
    .from(taxonomyLabel)
    .where(
      and(
        eq(taxonomyLabel.workspaceId, ctx.workspaceId),
        eq(taxonomyLabel.key, input.key),
      ),
    )
    .limit(1);
  if (existing) {
    const [row] = await db
      .update(taxonomyLabel)
      .set({
        labelFr: input.labelFr,
        labelEn: input.labelEn,
        promptEn: input.promptEn,
        category: input.category,
        threshold: input.threshold,
        active: input.active ?? true,
        updatedAt: new Date(),
      })
      .where(eq(taxonomyLabel.id, existing.id))
      .returning();
    return row;
  }
  const [row] = await db
    .insert(taxonomyLabel)
    .values({
      id: newId(),
      workspaceId: ctx.workspaceId,
      key: input.key,
      labelFr: input.labelFr,
      labelEn: input.labelEn,
      promptEn: input.promptEn,
      category: input.category,
      threshold: input.threshold,
      active: input.active ?? true,
    })
    .returning();
  return row;
}

export async function seedTaxonomy(workspaceId: string) {
  const existing = await db
    .select({ id: taxonomyLabel.id })
    .from(taxonomyLabel)
    .where(eq(taxonomyLabel.workspaceId, workspaceId))
    .limit(1);
  if (existing.length > 0) return;
  await db.insert(taxonomyLabel).values(
    DEFAULT_TAXONOMY.map((label) => ({
      id: newId(),
      workspaceId,
      key: label.key,
      labelFr: label.labelFr,
      labelEn: label.labelEn,
      promptEn: label.promptEn,
      category: label.category,
      threshold: label.threshold,
      active: true,
    })),
  );
}

export async function createSuggestionsForAsset(
  workspaceId: string,
  assetId: string,
  model: string,
  results: Array<{ key: string; confidence: number; source: string }>,
) {
  const [ws] = await db
    .select({
      autoApplyThreshold: workspace.aiAutoApplyThreshold,
      aiEnabled: workspace.aiEnabled,
    })
    .from(workspace)
    .where(eq(workspace.id, workspaceId))
    .limit(1);
  if (!ws?.aiEnabled) return;

  await db
    .delete(tagSuggestion)
    .where(and(eq(tagSuggestion.assetId, assetId), eq(tagSuggestion.status, "pending")));

  for (const result of results) {
    await db
      .insert(tagSuggestion)
      .values({
        id: newId(),
        workspaceId,
        assetId,
        labelKey: result.key,
        confidence: result.confidence,
        source: result.source,
        model,
        status: "pending",
      })
      .onConflictDoNothing();

    if (
      ws.autoApplyThreshold !== null &&
      result.confidence >= Number(ws.autoApplyThreshold)
    ) {
      const [label] = await db
        .select()
        .from(taxonomyLabel)
        .where(
          and(
            eq(taxonomyLabel.workspaceId, workspaceId),
            eq(taxonomyLabel.key, result.key),
          ),
        )
        .limit(1);
      if (label) {
        const [tagRow] = await db
          .insert(tag)
          .values({
            id: newId(),
            workspaceId,
            name: label.labelFr,
            slug: slugify(label.labelFr) || label.key,
          })
          .onConflictDoNothing()
          .returning();
        const tagId =
          tagRow?.id ??
          (
            await db
              .select({ id: tag.id })
              .from(tag)
              .where(
                and(
                  eq(tag.workspaceId, workspaceId),
                  eq(tag.slug, slugify(label.labelFr) || label.key),
                ),
              )
              .limit(1)
          )[0]?.id;
        if (tagId) {
          await db
            .insert(assetTag)
            .values({
              assetId,
              tagId,
              source: "ai",
              confidence: result.confidence,
            })
            .onConflictDoNothing();
        }
      }
    }
  }

  await db
    .update(asset)
    .set({ aiStatus: "ready", aiProcessedAt: new Date(), aiModel: model })
    .where(eq(asset.id, assetId));
}

export async function markAiProcessing(assetId: string) {
  await db.update(asset).set({ aiStatus: "processing" }).where(eq(asset.id, assetId));
}

export async function markAiFailed(assetId: string) {
  await db.update(asset).set({ aiStatus: "failed" }).where(eq(asset.id, assetId));
}

export async function reanalyzeAsset(ctx: Ctx, assetId: string) {
  requireCapability(ctx, "ai:manage");
  const [row] = await db
    .select({ id: asset.id })
    .from(asset)
    .where(and(eq(asset.id, assetId), eq(asset.workspaceId, ctx.workspaceId)))
    .limit(1);
  if (!row) throw notFound("Asset not found");
  await db
    .update(asset)
    .set({ aiStatus: "pending", aiProcessedAt: null })
    .where(eq(asset.id, assetId));
  await enqueueAi({ assetId, workspaceId: ctx.workspaceId });
  return { ok: true };
}

export async function backfillAi(ctx: Ctx) {
  requireCapability(ctx, "ai:manage");
  const rows = await db
    .select({ id: asset.id })
    .from(asset)
    .where(
      and(
        eq(asset.workspaceId, ctx.workspaceId),
        sql`${asset.deletedAt} is null`,
        sql`${asset.aiStatus} in ('pending', 'failed')`,
      ),
    )
    .limit(500);
  for (const row of rows) {
    await enqueueAi({ assetId: row.id, workspaceId: ctx.workspaceId });
  }
  return { queued: rows.length };
}

export async function getSuggestionAssetIds(ctx: Ctx, limit = 100) {
  const rows = await db
    .selectDistinct({ assetId: tagSuggestion.assetId })
    .from(tagSuggestion)
    .innerJoin(asset, eq(asset.id, tagSuggestion.assetId))
    .where(
      and(
        eq(tagSuggestion.workspaceId, ctx.workspaceId),
        eq(tagSuggestion.status, "pending"),
        sql`${asset.deletedAt} is null`,
      ),
    )
    .limit(limit);
  return rows.map((row) => row.assetId);
}

export async function reviewStats(ctx: Ctx) {
  const [row] = await db
    .select({
      pending: sql<number>`count(*) filter (where ${tagSuggestion.status} = 'pending')::int`,
      accepted: sql<number>`count(*) filter (where ${tagSuggestion.status} = 'accepted')::int`,
      rejected: sql<number>`count(*) filter (where ${tagSuggestion.status} = 'rejected')::int`,
    })
    .from(tagSuggestion)
    .where(eq(tagSuggestion.workspaceId, ctx.workspaceId));
  return row ?? { pending: 0, accepted: 0, rejected: 0 };
}
