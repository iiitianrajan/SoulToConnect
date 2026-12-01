const { redisEnabled, createRedisConnection } = require("../config/redis");

const PREFIX = "stc:cache:";
const createCacheClient = () => createRedisConnection("cache", {
  maxRetriesPerRequest: 1,
  connectTimeout: 1200,
  retryStrategy: () => null,
});
let cacheRedis = createCacheClient();
let connectPromise = null;
let unavailableUntil = 0;

const getClient = async () => {
  if (!redisEnabled || !cacheRedis) return null;
  if (cacheRedis.status === "ready") return cacheRedis;
  if (Date.now() < unavailableUntil) return null;
  if (cacheRedis.status === "end") cacheRedis = createCacheClient();
  if (!cacheRedis || cacheRedis.status !== "wait") return null;
  if (!connectPromise) {
    connectPromise = cacheRedis.connect()
      .then(() => cacheRedis)
      .catch((error) => {
        console.warn(`[Cache] Redis unavailable; using database fallback: ${error.message}`);
        unavailableUntil = Date.now() + 30000;
        return null;
      })
      .finally(() => { connectPromise = null; });
  }
  return connectPromise;
};

const cacheGet = async (key) => {
  try {
    const client = await getClient();
    if (!client) return null;
    const value = await client.get(`${PREFIX}${key}`);
    return value ? JSON.parse(value) : null;
  } catch (error) {
    console.warn(`[Cache] Read failed: ${error.message}`);
    return null;
  }
};

const cacheSet = async (key, value, ttlSeconds = 60) => {
  try {
    const client = await getClient();
    if (!client) return false;
    await client.set(`${PREFIX}${key}`, JSON.stringify(value), "EX", ttlSeconds);
    return true;
  } catch (error) {
    console.warn(`[Cache] Write failed: ${error.message}`);
    return false;
  }
};

const clearPublicCache = async () => {
  try {
    const client = await getClient();
    if (!client) return 0;
    let cursor = "0";
    let removed = 0;
    do {
      const [nextCursor, keys] = await client.scan(cursor, "MATCH", `${PREFIX}*`, "COUNT", 100);
      cursor = nextCursor;
      if (keys.length) {
        removed += await client.del(...keys);
      }
    } while (cursor !== "0");
    return removed;
  } catch (error) {
    console.warn(`[Cache] Invalidation failed: ${error.message}`);
    return 0;
  }
};

module.exports = { cacheGet, cacheSet, clearPublicCache };
