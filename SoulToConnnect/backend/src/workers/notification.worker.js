const { Worker } = require("bullmq");
const { redisEnabled, createRedisConnection } = require("../config/redis");
const { QUEUE_NAME, deliverDirectly } = require("../services/notificationQueue.service");
const Notification = require("../models/Notification");

let worker = null;
const configuredConcurrency = Number(process.env.NOTIFICATION_QUEUE_CONCURRENCY || 5);
const concurrency = Number.isInteger(configuredConcurrency) && configuredConcurrency > 0
  ? Math.min(configuredConcurrency, 25)
  : 5;

const startNotificationWorker = () => {
  if (!redisEnabled) {
    console.log("[Notification worker] REDIS_URL is not configured; notifications will be delivered directly");
    return null;
  }
  if (worker) return worker;

  const connection = createRedisConnection("notification-worker", {
    maxRetriesPerRequest: null,
  });
  worker = new Worker(
    QUEUE_NAME,
    async (job) => deliverDirectly(job.name, job.data),
    { connection, concurrency },
  );

  worker.on("completed", (job, result) => {
    if (job.data?.notificationId) {
      const deliveryStatus = result?.fallback ? "simulated" : "sent";
      Notification.updateOne(
        { _id: job.data.notificationId },
        { $set: { "delivery.email": deliveryStatus } },
      ).catch((error) => console.error(`[Notification worker] Unable to record email delivery: ${error.message}`));
    }
    const mode = result?.fallback ? "console fallback" : "email delivery";
    console.log(`[Notification worker] Completed ${job.name} (${job.id}) via ${mode}`);
  });
  worker.on("failed", (job, error) => {
    if (job?.data?.notificationId) {
      Notification.updateOne(
        { _id: job.data.notificationId },
        { $set: { "delivery.email": "failed" } },
      ).catch(() => undefined);
    }
    console.error(`[Notification worker] Failed ${job?.name || "job"} (${job?.id || "unknown"}): ${error.message}`);
  });
  worker.on("error", (error) => console.error(`[Notification worker] ${error.message}`));
  return worker;
};

const closeNotificationWorker = async () => {
  if (worker) {
    await worker.close();
    worker = null;
  }
};

module.exports = { startNotificationWorker, closeNotificationWorker };
