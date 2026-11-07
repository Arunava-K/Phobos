import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import exifr from "exifr";
import { rgbaToThumbHash } from "thumbhash";
import { fileTypeFromBuffer } from "file-type";

const run = promisify(execFile);

export const IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/heic",
  "image/heif",
]);

export const VIDEO_MIME_TYPES = new Set([
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "video/x-m4v",
]);

export function isImage(mime: string) {
  return IMAGE_MIME_TYPES.has(mime);
}

export function isVideo(mime: string) {
  return VIDEO_MIME_TYPES.has(mime);
}

export function sha256(buffer: Uint8Array): string {
  return createHash("sha256").update(buffer).digest("hex");
}

export function extensionFromFilename(filename: string): string {
  const match = /\.([a-z0-9]+)$/i.exec(filename);
  return match?.[1]?.toLowerCase() ?? "bin";
}

export function extensionFromMime(mime: string): string {
  return (
    {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "image/avif": "avif",
      "image/heic": "heic",
      "image/heif": "heif",
      "video/mp4": "mp4",
      "video/quicktime": "mov",
      "video/webm": "webm",
      "video/x-m4v": "m4v",
    }[mime] ?? "bin"
  );
}

export async function sniffMime(buffer: Uint8Array, fallback: string) {
  const detected = await fileTypeFromBuffer(buffer);
  return detected?.mime ?? fallback;
}

export interface ImageMetadata {
  width: number | null;
  height: number | null;
  capturedAt: Date | null;
  camera: string | null;
  lat: number | null;
  lng: number | null;
}

export interface ImageRendition {
  buffer: Buffer;
  width: number;
  height: number;
  format: string;
}

export interface ProcessedImage {
  metadata: ImageMetadata;
  thumb: ImageRendition;
  preview: ImageRendition;
  thumbhash: string;
}

export async function processImage(buffer: Uint8Array): Promise<ProcessedImage> {
  const input = sharp(buffer, { limitInputPixels: 100_000_000 });
  const metadata = await input.metadata();
  const width = metadata.autoOrient?.width ?? metadata.width ?? null;
  const height = metadata.autoOrient?.height ?? metadata.height ?? null;

  const exif = await exifr
    .parse(buffer, {
      pick: [
        "DateTimeOriginal",
        "CreateDate",
        "Make",
        "Model",
        "GPSLatitude",
        "GPSLongitude",
        "latitude",
        "longitude",
      ],
    })
    .catch(() => null);

  const capturedAt = exif?.DateTimeOriginal ?? exif?.CreateDate ?? null;
  const camera =
    [exif?.Make, exif?.Model].filter(Boolean).join(" ").trim() || null;
  const lat = exif?.latitude ?? exif?.GPSLatitude ?? null;
  const lng = exif?.longitude ?? exif?.GPSLongitude ?? null;

  const thumbBuffer = await sharp(buffer, { limitInputPixels: 100_000_000 })
    .rotate()
    .resize({ width: 480, height: 480, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();

  const previewBuffer = await sharp(buffer, { limitInputPixels: 100_000_000 })
    .rotate()
    .resize({ width: 1280, height: 1280, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();

  const thumbMeta = await sharp(thumbBuffer).metadata();
  const previewMeta = await sharp(previewBuffer).metadata();

  const hashSample = await sharp(buffer, { limitInputPixels: 100_000_000 })
    .rotate()
    .resize({ width: 100, height: 100, fit: "inside", withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const thumbhash = Buffer.from(
    rgbaToThumbHash(hashSample.info.width, hashSample.info.height, hashSample.data),
  ).toString("base64");

  return {
    metadata: { width, height, capturedAt, camera, lat, lng },
    thumb: {
      buffer: thumbBuffer,
      width: thumbMeta.width ?? 0,
      height: thumbMeta.height ?? 0,
      format: "webp",
    },
    preview: {
      buffer: previewBuffer,
      width: previewMeta.width ?? 0,
      height: previewMeta.height ?? 0,
      format: "webp",
    },
    thumbhash,
  };
}

export interface VideoMetadata {
  width: number | null;
  height: number | null;
  durationMs: number | null;
  capturedAt: Date | null;
  camera: string | null;
}

export async function probeVideo(buffer: Uint8Array): Promise<VideoMetadata> {
  const dir = await mkdtemp(join(tmpdir(), "phobos-video-"));
  const path = join(dir, "input");
  try {
    await writeFile(path, buffer);
    const { stdout } = await run("ffprobe", [
      "-v",
      "quiet",
      "-print_format",
      "json",
      "-show_format",
      "-show_streams",
      path,
    ]);
    const info = JSON.parse(stdout) as {
      format?: { duration?: string; tags?: Record<string, string> };
      streams?: Array<{
        codec_type?: string;
        width?: number;
        height?: number;
        tags?: Record<string, string>;
      }>;
    };
    const stream = info.streams?.find((s) => s.codec_type === "video");
    const tags = { ...info.format?.tags, ...stream?.tags };
    const dateValue = tags?.creation_time ?? tags?.["com.apple.quicktime.creationdate"];
    return {
      width: stream?.width ?? null,
      height: stream?.height ?? null,
      durationMs: info.format?.duration
        ? Math.round(Number(info.format.duration) * 1000)
        : null,
      capturedAt: dateValue ? new Date(dateValue) : null,
      camera: tags?.["com.apple.quicktime.make"]
        ? `${tags["com.apple.quicktime.make"]} ${tags["com.apple.quicktime.model"] ?? ""}`.trim()
        : null,
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function videoPoster(buffer: Uint8Array): Promise<Buffer> {
  const dir = await mkdtemp(join(tmpdir(), "phobos-poster-"));
  const path = join(dir, "input");
  try {
    await writeFile(path, buffer);
    const { stdout } = await run(
      "ffmpeg",
      [
        "-ss",
        "1",
        "-i",
        path,
        "-frames:v",
        "1",
        "-vf",
        "scale='min(1280,iw)':-2",
        "-f",
        "image2pipe",
        "-vcodec",
        "mjpeg",
        "pipe:1",
      ],
      { encoding: "buffer", maxBuffer: 30 * 1024 * 1024 },
    );
    return stdout;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function videoPreview(buffer: Uint8Array): Promise<Buffer> {
  const dir = await mkdtemp(join(tmpdir(), "phobos-preview-"));
  const input = join(dir, "input");
  const output = join(dir, "preview.mp4");
  try {
    await writeFile(input, buffer);
    await run("ffmpeg", [
      "-y",
      "-i",
      input,
      "-vf",
      "scale=-2:720",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "28",
      "-movflags",
      "+faststart",
      "-an",
      output,
    ]);
    return await readFile(output);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function videoKeyframes(buffer: Uint8Array, count = 3): Promise<Buffer[]> {
  const dir = await mkdtemp(join(tmpdir(), "phobos-frames-"));
  const path = join(dir, "input");
  try {
    await writeFile(path, buffer);
    const { stdout } = await run("ffprobe", [
      "-v",
      "quiet",
      "-print_format",
      "json",
      "-show_format",
      path,
    ]);
    const info = JSON.parse(stdout) as { format?: { duration?: string } };
    const duration = Number(info.format?.duration ?? 0) || 1;
    const frames: Buffer[] = [];
    for (let i = 0; i < count; i++) {
      const timestamp = (duration * (i + 1)) / (count + 1);
      const { stdout: frame } = await run(
        "ffmpeg",
        [
          "-ss",
          String(timestamp),
          "-i",
          path,
          "-frames:v",
          "1",
          "-vf",
          "scale='min(640,iw)':-2",
          "-f",
          "image2pipe",
          "-vcodec",
          "mjpeg",
          "pipe:1",
        ],
        { encoding: "buffer", maxBuffer: 20 * 1024 * 1024 },
      );
      if (frame.length > 0) frames.push(frame);
    }
    return frames;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function imageToDataUri(buffer: Uint8Array, mime = "image/jpeg") {
  return `data:${mime};base64,${Buffer.from(buffer).toString("base64")}`;
}
