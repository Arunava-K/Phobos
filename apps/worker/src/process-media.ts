import { and, eq } from "drizzle-orm";
import { db, asset, assetRendition } from "@phobos/db";
import { getStorage, originalKey, renditionKey } from "@phobos/storage";
import {
  processImage,
  probeVideo,
  videoPoster,
  videoPreview,
} from "@phobos/media";
import { enqueueAi } from "@phobos/jobs";
import { newId } from "@phobos/services";
import type { MediaJob } from "@phobos/jobs";

export async function processMediaJob(job: MediaJob) {
  const [row] = await db
    .select()
    .from(asset)
    .where(and(eq(asset.id, job.assetId), eq(asset.workspaceId, job.workspaceId)))
    .limit(1);
  if (!row) throw new Error(`Asset ${job.assetId} not found`);
  if (row.status === "ready") {
    await enqueueAi(job).catch(() => undefined);
    return;
  }

  try {
    const storage = getStorage();
    const buffer = await storage.getBuffer(row.originalKey);
    const renditions: Array<{
      variant: string;
      key: string;
      width: number;
      height: number;
      format: string;
      size: number;
    }> = [];

    let width: number | null = row.width;
    let height: number | null = row.height;
    let durationMs: number | null = row.durationMs;
    let capturedAt = row.capturedAt;
    let camera = row.camera;
    let lat = row.lat;
    let lng = row.lng;
    let thumbhash = row.thumbhash;

    if (row.kind === "image") {
      const processed = await processImage(buffer);
      width = processed.metadata.width;
      height = processed.metadata.height;
      capturedAt = processed.metadata.capturedAt ?? capturedAt;
      camera = processed.metadata.camera ?? camera;
      lat = processed.metadata.lat ?? lat;
      lng = processed.metadata.lng ?? lng;
      thumbhash = processed.thumbhash;
      for (const [variant, rendition] of [
        ["thumb", processed.thumb],
        ["preview", processed.preview],
      ] as const) {
        const key = renditionKey(row.workspaceId, row.id, variant, "webp");
        await storage.put(key, rendition.buffer, "image/webp");
        renditions.push({
          variant,
          key,
          width: rendition.width,
          height: rendition.height,
          format: "webp",
          size: rendition.buffer.length,
        });
      }
    } else {
      const probe = await probeVideo(buffer);
      width = probe.width ?? width;
      height = probe.height ?? height;
      durationMs = probe.durationMs ?? durationMs;
      capturedAt = probe.capturedAt ?? capturedAt;
      camera = probe.camera ?? camera;
      const posterJpeg = await videoPoster(buffer);
      const poster = await processImage(posterJpeg);
      thumbhash = poster.thumbhash;
      const posterKey = renditionKey(row.workspaceId, row.id, "poster", "webp");
      await storage.put(posterKey, poster.preview.buffer, "image/webp");
      renditions.push({
        variant: "poster",
        key: posterKey,
        width: poster.preview.width,
        height: poster.preview.height,
        format: "webp",
        size: poster.preview.buffer.length,
      });
      for (const [variant, rendition] of [
        ["thumb", poster.thumb],
        ["preview", poster.preview],
      ] as const) {
        const key = renditionKey(row.workspaceId, row.id, variant, "webp");
        await storage.put(key, rendition.buffer, "image/webp");
        renditions.push({
          variant,
          key,
          width: rendition.width,
          height: rendition.height,
          format: "webp",
          size: rendition.buffer.length,
        });
      }
      const previewBuffer = await videoPreview(buffer);
      const videoKey = renditionKey(row.workspaceId, row.id, "video", "mp4");
      await storage.put(videoKey, previewBuffer, "video/mp4");
      renditions.push({
        variant: "video",
        key: videoKey,
        width: 720,
        height: 405,
        format: "mp4",
        size: previewBuffer.length,
      });
    }

    await db.delete(assetRendition).where(eq(assetRendition.assetId, row.id));
    if (renditions.length > 0) {
      await db.insert(assetRendition).values(
        renditions.map((rendition) => ({
          id: newId(),
          assetId: row.id,
          variant: rendition.variant,
          key: rendition.key,
          width: rendition.width,
          height: rendition.height,
          format: rendition.format,
          sizeBytes: rendition.size,
        })),
      );
    }

    await db
      .update(asset)
      .set({
        status: "ready",
        width,
        height,
        durationMs,
        capturedAt,
        camera,
        lat,
        lng,
        thumbhash,
        updatedAt: new Date(),
      })
      .where(eq(asset.id, row.id));

    await enqueueAi({ assetId: row.id, workspaceId: row.workspaceId }).catch((error) => {
      console.warn("[media] AI enqueue failed", error);
    });
    console.log(`[media] processed ${row.id} (${row.kind})`);
  } catch (error) {
    await db
      .update(asset)
      .set({ status: "failed", updatedAt: new Date() })
      .where(eq(asset.id, row.id));
    throw error;
  }
}
