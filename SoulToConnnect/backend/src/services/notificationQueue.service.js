const { Queue } = require("bullmq");
const { redisEnabled, createRedisConnection } = require("../config/redis");
const {
  sendRegistrationEmail,
  sendPaymentSuccessEmail,
  sendServiceEventEmail,
} = require("./email.service");

const QUEUE_NAME = "soul-to-connect-notifications";
const producerConnection = createRedisConnection("notification-producer", {
  maxRetriesPerRequest: 1,
});

const notificationQueue = redisEnabled && producerConnection
  ? new Queue(QUEUE_NAME, {
      connection: producerConnection,
      defaultJobOptions: {
        attempts: 5,
        backoff: { type: "exponential", delay: 3000 },
        removeOnComplete: { age: 24 * 60 * 60, count: 1000 },
        removeOnFail: { age: 7 * 24 * 60 * 60, count: 5000 },
      },
    })
  : null;

const deliverDirectly = async (type, data) => {
  if (type === "USER_SIGNUP") {
    return sendRegistrationEmail(data.email, data.name);
  }
  if (type === "PAYMENT_SUCCESS") {
    return sendPaymentSuccessEmail(data);
  }
  if (type === "SERVICE_EVENT") {
    return sendServiceEventEmail(data);
  }
  throw new Error(`Unsupported notification type: ${type}`);
};

const scheduleDirectFallback = (type, data) => {
  setImmediate(() => {
    deliverDirectly(type, data).catch((error) => {
      console.error(`[Notification fallback:${type}] ${error.message}`);
    });
  });
};

const enqueueNotificationEmail = async (type, data, options = {}) => {
  if (!notificationQueue) {
    scheduleDirectFallback(type, data);
    return { queued: false, fallback: true };
  }

  try {
    const job = await notificationQueue.add(type, data, {
      ...(options.jobId ? { jobId: options.jobId } : {}),
    });
    return { queued: true, jobId: job.id };
  } catch (error) {
    console.warn(`[Notification queue] Enqueue failed; using direct fallback: ${error.message}`);
    scheduleDirectFallback(type, data);
    return { queued: false, fallback: true };
  }
};

const closeNotificationQueue = async () => {
  if (notificationQueue) await notificationQueue.close();
};

module.exports = {
  QUEUE_NAME,
  enqueueNotificationEmail,
  closeNotificationQueue,
  deliverDirectly,
};
