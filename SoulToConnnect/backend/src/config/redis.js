const IORedis = require("ioredis");

const redisUrl = process.env.REDIS_URL;
const redisEnabled = Boolean(redisUrl);
const connections = new Set();

const attachLogging = (connection, label) => {
  let lastErrorAt = 0;
  connection.on("error", (error) => {
    const now = Date.now();
    if (now - lastErrorAt > 30000) {
      console.warn(`[Redis:${label}] ${error.message}`);
      lastErrorAt = now;
    }
  });
  connection.on("ready", () => console.log(`[Redis:${label}] ready`));
  connections.add(connection);
  return connection;
};

const createRedisConnection = (label, options = {}) => {
  if (!redisEnabled) return null;
  return attachLogging(new IORedis(redisUrl, {
    lazyConnect: true,
    enableReadyCheck: true,
    connectTimeout: 5000,
    retryStrategy: (attempt) => Math.min(attempt * 250, 5000),
    ...options,
  }), label);
};

const closeRedisConnections = async () => {
  await Promise.allSettled([...connections].map(async (connection) => {
    if (["wait", "end"].includes(connection.status)) return;
    await connection.quit();
  }));
  connections.clear();
};

module.exports = {
  redisEnabled,
  createRedisConnection,
  closeRedisConnections,
};
