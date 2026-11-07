import { createReadStream } from "node:fs";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { existsSync } from "node:fs";
import type { Readable } from "node:stream";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { loadSharedEnv } from "@phobos/config";

export interface Storage {
  put(key: string, data: Uint8Array, contentType: string): Promise<void>;
  getStream(key: string): Promise<Readable>;
  getBuffer(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
  signedUrl(key: string, expiresIn?: number): Promise<string | null>;
  presignPut(key: string, contentType: string, expiresIn?: number): Promise<string | null>;
}

function findRepoRoot(start: string): string {
  let current = resolve(start);
  for (let i = 0; i < 8; i++) {
    if (existsSync(join(current, "pnpm-workspace.yaml"))) return current;
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return resolve(start);
}

function safeKey(key: string): string {
  const normalized = key.replaceAll("\\", "/").replace(/^\/+/, "");
  if (normalized.includes("..")) throw new Error("Invalid storage key");
  return normalized;
}

class LocalStorage implements Storage {
  private readonly root: string;

  constructor(directory: string) {
    const repoRoot = findRepoRoot(process.cwd());
    this.root = isAbsolute(directory)
      ? directory
      : join(repoRoot, directory.replace(/^\.\//, ""));
  }

  private path(key: string) {
    return join(this.root, safeKey(key));
  }

  async put(key: string, data: Uint8Array, _contentType: string): Promise<void> {
    const path = this.path(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, data);
  }

  async getStream(key: string): Promise<Readable> {
    return createReadStream(this.path(key));
  }

  async getBuffer(key: string): Promise<Buffer> {
    return readFile(this.path(key));
  }

  async delete(key: string): Promise<void> {
    await rm(this.path(key), { force: true });
  }

  async exists(key: string): Promise<boolean> {
    try {
      await stat(this.path(key));
      return true;
    } catch {
      return false;
    }
  }

  async signedUrl(): Promise<string | null> {
    return null;
  }

  async presignPut(): Promise<string | null> {
    return null;
  }
}

class S3Storage implements Storage {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor() {
    const env = loadSharedEnv();
    this.bucket = env.S3_BUCKET;
    this.client = new S3Client({
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT || undefined,
      forcePathStyle: env.S3_FORCE_PATH_STYLE === "true",
      credentials:
        env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY
          ? {
              accessKeyId: env.S3_ACCESS_KEY_ID,
              secretAccessKey: env.S3_SECRET_ACCESS_KEY,
            }
          : undefined,
    });
  }

  async put(key: string, data: Uint8Array, contentType: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: safeKey(key),
        Body: data,
        ContentType: contentType,
      }),
    );
  }

  async getStream(key: string): Promise<Readable> {
    const result = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: safeKey(key) }),
    );
    return result.Body as Readable;
  }

  async getBuffer(key: string): Promise<Buffer> {
    const result = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: safeKey(key) }),
    );
    const bytes = await result.Body?.transformToByteArray();
    return Buffer.from(bytes ?? new Uint8Array());
  }

  async delete(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: safeKey(key) }),
    );
  }

  async exists(key: string): Promise<boolean> {
    try {
      await this.client.send(
        new HeadObjectCommand({ Bucket: this.bucket, Key: safeKey(key) }),
      );
      return true;
    } catch {
      return false;
    }
  }

  async signedUrl(key: string, expiresIn = 900): Promise<string | null> {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.bucket, Key: safeKey(key) }),
      { expiresIn },
    );
  }

  async presignPut(key: string, contentType: string, expiresIn = 900): Promise<string | null> {
    return getSignedUrl(
      this.client,
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: safeKey(key),
        ContentType: contentType,
      }),
      { expiresIn },
    );
  }
}

let instance: Storage | null = null;

export function getStorage(): Storage {
  if (instance) return instance;
  const env = loadSharedEnv();
  instance =
    env.STORAGE_DRIVER === "s3" ? new S3Storage() : new LocalStorage(env.STORAGE_DIR);
  return instance;
}

export function originalKey(workspaceId: string, assetId: string, extension: string) {
  return `ws/${workspaceId}/assets/${assetId}/original.${extension.replace(/^\./, "")}`;
}

export function renditionKey(workspaceId: string, assetId: string, variant: string, format: string) {
  return `ws/${workspaceId}/assets/${assetId}/r/${variant}.${format}`;
}
