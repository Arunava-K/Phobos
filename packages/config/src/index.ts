import { config as loadDotenv } from "dotenv";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { z } from "zod";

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

// Load the monorepo root .env regardless of the app's working directory.
loadDotenv({ path: join(findRepoRoot(process.cwd()), ".env"), quiet: true });
loadDotenv({ quiet: true });

const nodeEnv = z.enum(["development", "test", "production"]).default("development");

const shared = z.object({
  NODE_ENV: nodeEnv,
  DATABASE_URL: z
    .string()
    .default("postgres://phobos:phobos@localhost:5432/phobos"),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  APP_URL: z.string().default("http://localhost:3000"),
  API_INTERNAL_URL: z.string().default("http://localhost:3001"),
  API_PUBLIC_URL: z.string().default("http://localhost:3001"),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32)
    .default("dev-only-change-me-please-32-characters"),
  BETTER_AUTH_URL: z.string().default("http://localhost:3001"),
  STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
  STORAGE_DIR: z.string().default("./.data/storage"),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default("auto"),
  S3_BUCKET: z.string().default("phobos"),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_FORCE_PATH_STYLE: z.string().default("true"),
  SMTP_HOST: z.string().default("localhost"),
  SMTP_PORT: z.coerce.number().default(1025),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_FROM: z.string().default("Phobos <noreply@phobos.local>"),
  AI_PROVIDER: z.enum(["stub", "local", "disabled"]).default("stub"),
  AI_MODEL: z.string().default("Xenova/clip-vit-base-patch32"),
  AI_MIN_CONFIDENCE: z.coerce.number().min(0).max(1).default(0.3),
  AI_AUTO_APPLY_THRESHOLD: z
    .string()
    .optional()
    .transform((v) => (v && v.length > 0 ? Number(v) : undefined)),
  AI_CACHE_DIR: z.string().default("./.data/models"),
});

export type SharedEnv = z.infer<typeof shared>;

export function loadSharedEnv(): SharedEnv {
  return shared.parse(process.env);
}

export function loadApiEnv() {
  return shared
    .extend({
      PORT: z.coerce.number().default(3001),
      CORS_ORIGINS: z.string().default("http://localhost:3000"),
    })
    .parse(process.env);
}

export function loadWorkerEnv() {
  return shared
    .extend({
      MEDIA_CONCURRENCY: z.coerce.number().default(2),
      AI_CONCURRENCY: z.coerce.number().default(1),
    })
    .parse(process.env);
}

export function loadAiEnv() {
  return shared
    .extend({
      AI_CONCURRENCY: z.coerce.number().default(1),
    })
    .parse(process.env);
}

export type ApiEnv = ReturnType<typeof loadApiEnv>;
export type WorkerEnv = ReturnType<typeof loadWorkerEnv>;
export type AiEnv = ReturnType<typeof loadAiEnv>;
