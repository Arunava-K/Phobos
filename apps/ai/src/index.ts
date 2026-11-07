import { Worker } from "bullmq";
import { and, eq } from "drizzle-orm";
import { db, asset, folder, tag, assetTag, taxonomyLabel, workspace } from "@phobos/db";
import { loadAiEnv } from "@phobos/config";
import { createRedisConnection, QUEUE, type AiJob } from "@phobos/jobs";
import { getStorage } from "@phobos/storage";
import { videoKeyframes } from "@phobos/media";
import { createTaggingProvider } from "@phobos/ai";
import {
  createSuggestionsForAsset,
  markAiFailed,
  markAiProcessing,
} from "@phobos/services";

const env = loadAiEnv();

async function processAiJob(job: AiJob) {
  const [row] = await db
    .select({
      id: asset.id,
      workspaceId: asset.workspaceId,
      kind: asset.kind,
      title: asset.title,
      originalKey: asset.originalKey,
      aiStatus: asset.aiStatus,
      folderId: asset.folderId,
    })
    .from(asset)
    .where(and(eq(asset.id, job.assetId), eq(asset.workspaceId, job.workspaceId)))
    .limit(1);
  if (!row) throw new Error(`Asset ${job.assetId} not found`);

  const [ws] = await db
    .select({
      enabled: workspace.aiEnabled,
      provider: workspace.aiProvider,
      minConfidence: workspace.aiMinConfidence,
    })
    .from(workspace)
    .where(eq(workspace.id, row.workspaceId))
    .limit(1);
  if (!ws?.enabled || ws.provider === "disabled") {
    await db.update(asset).set({ aiStatus: "disabled" }).where(eq(asset.id, row.id));
    return;
  }

  await markAiProcessing(row.id);
  try {
    const provider = createTaggingProvider(ws.provider as "stub" | "local" | "disabled");
    const buffer = await getStorage().getBuffer(row.originalKey);
    const frames =
      row.kind === "video" ? await videoKeyframes(buffer, 3) : [buffer];

    const taxonomy = await db
      .select()
      .from(taxonomyLabel)
      .where(
        and(
          eq(taxonomyLabel.workspaceId, row.workspaceId),
          eq(taxonomyLabel.active, true),
        ),
      );

    const [folderRow] = row.folderId
      ? await db
          .select({ name: folder.name })
          .from(folder)
          .where(
            and(eq(folder.id, row.folderId), eq(folder.workspaceId, row.workspaceId)),
          )
          .limit(1)
      : [];

    const tagRows = await db
      .select({ name: tag.name })
      .from(assetTag)
      .innerJoin(tag, eq(tag.id, assetTag.tagId))
      .where(eq(assetTag.assetId, row.id));

    const results = await provider.tag({
      frames,
      taxonomy: taxonomy.map((label) => ({
        key: label.key,
        labelFr: label.labelFr,
        labelEn: label.labelEn,
        promptEn: label.promptEn,
        category: label.category,
        threshold: label.threshold,
      })),
      hints: {
        title: row.title,
        folderName: folderRow?.name ?? null,
        tags: tagRows.map((entry) => entry.name),
      },
    });

    await createSuggestionsForAsset(row.workspaceId, row.id, provider.model, results);
    await db
      .update(asset)
      .set({ aiStatus: "ready", aiProcessedAt: new Date(), aiModel: provider.model })
      .where(eq(asset.id, row.id));
    console.log(`[ai] ${row.id} → ${results.length} suggestions (${provider.id})`);
  } catch (error) {
    await markAiFailed(row.id);
    throw error;
  }
}

const worker = new Worker(QUEUE.ai, async (job) => processAiJob(job.data), {
  connection: createRedisConnection(),
  concurrency: env.AI_CONCURRENCY,
});

worker.on("failed", (job, error) => {
  console.error(`[ai] job ${job?.id ?? "?"} failed`, error.message);
});
worker.on("error", (error) => console.error("[ai] worker error", error));

console.log(`Phobos AI worker ready (provider default: ${env.AI_PROVIDER})`);

async function shutdown() {
  await worker.close();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
