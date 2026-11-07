import { Worker } from "bullmq";
import { loadWorkerEnv } from "@phobos/config";
import { createRedisConnection, getQueue, QUEUE } from "@phobos/jobs";
import { purgeTrash } from "@phobos/services";
import { sendEmail } from "@phobos/email";
import { processMediaJob } from "./process-media";

const env = loadWorkerEnv();

const mediaWorker = new Worker(
  QUEUE.media,
  async (job) => processMediaJob(job.data),
  { connection: createRedisConnection(), concurrency: env.MEDIA_CONCURRENCY },
);

const maintenanceWorker = new Worker(
  QUEUE.maintenance,
  async (job) => {
    if (job.data?.type === "trash") {
      const removed = await purgeTrash(30);
      console.log(`[maintenance] purged ${removed} trashed assets`);
    }
  },
  { connection: createRedisConnection(), concurrency: 1 },
);

const emailWorker = new Worker(
  QUEUE.email,
  async (job) => sendEmail(job.data),
  { connection: createRedisConnection(), concurrency: 2 },
);

for (const worker of [mediaWorker, maintenanceWorker, emailWorker]) {
  worker.on("failed", (job, error) => {
    console.error(`[${worker.name}] job ${job?.id ?? "?"} failed`, error.message);
  });
  worker.on("error", (error) => console.error(`[${worker.name}] error`, error));
}

void getQueue(QUEUE.maintenance)
  .upsertJobScheduler(
    "trash-purge",
    { pattern: "0 3 * * *" },
    { name: "purge", data: { type: "trash" } },
  )
  .then(() => console.log("[maintenance] daily trash purge scheduled for 03:00"))
  .catch((error) => console.warn("[maintenance] could not schedule purge", error));

console.log(
  `Phobos worker ready (media concurrency ${env.MEDIA_CONCURRENCY}, queues: media, maintenance, email)`,
);

async function shutdown() {
  console.log("Shutting down worker…");
  await Promise.all([
    mediaWorker.close(),
    maintenanceWorker.close(),
    emailWorker.close(),
  ]);
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
