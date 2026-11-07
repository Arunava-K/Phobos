import { Queue } from "bullmq";
import IORedis from "ioredis";
import { loadSharedEnv } from "@phobos/config";

export const QUEUE = {
  media: "media",
  ai: "ai",
  maintenance: "maintenance",
  email: "email",
} as const;

export interface MediaJob {
  assetId: string;
  workspaceId: string;
}

export interface AiJob {
  assetId: string;
  workspaceId: string;
}

export interface PurgeJob {
  type: "trash" | "orphans";
}

export interface EmailJob {
  to: string;
  subject: string;
  html: string;
}

export function createRedisConnection() {
  const env = loadSharedEnv();
  return new IORedis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  });
}

let queues: Map<string, Queue> | null = null;

function getQueues() {
  if (queues) return queues;
  const connection = createRedisConnection();
  queues = new Map(
    Object.values(QUEUE).map((name) => [
      name,
      new Queue(name, { connection, defaultJobOptions: { removeOnComplete: 500, removeOnFail: 1000 } }),
    ]),
  );
  return queues;
}

export function getQueue(name: (typeof QUEUE)[keyof typeof QUEUE]) {
  const queue = getQueues().get(name);
  if (!queue) throw new Error(`Unknown queue: ${name}`);
  return queue;
}

export async function enqueueMedia(job: MediaJob) {
  return getQueue(QUEUE.media).add("process", job, {
    jobId: `media-${job.assetId}`,
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
  });
}

export async function enqueueAi(job: AiJob) {
  return getQueue(QUEUE.ai).add("tag", job, {
    jobId: `ai-${job.assetId}-${Date.now()}`,
    attempts: 3,
    backoff: { type: "exponential", delay: 5000 },
  });
}

export async function enqueueEmail(job: EmailJob) {
  return getQueue(QUEUE.email).add("send", job, {
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
  });
}

export async function enqueuePurge(type: PurgeJob["type"]) {
  return getQueue(QUEUE.maintenance).add("purge", { type }, { attempts: 1 });
}

export async function closeQueues() {
  if (!queues) return;
  await Promise.all([...queues.values()].map((queue) => queue.close()));
  queues = null;
}
