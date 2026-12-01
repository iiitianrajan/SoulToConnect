const crypto = require("crypto");
const { cacheGet, cacheSet, clearPublicCache } = require("../services/cache.service");

const CACHEABLE_PUBLIC_ROUTES = [
  /^\/api\/services(?:\/[a-f\d]{24}(?:\/providers)?)?\/?$/i,
  /^\/api\/providers\/?$/,
  /^\/api\/providers\/[a-f\d]{24}(?:\/availability)?\/?$/i,
  /^\/api\/puja(?:\/[a-f\d]{24})?\/?$/i,
  /^\/api\/astrologer(?:\/[a-f\d]{24})?\/?$/i,
  /^\/api\/blog(?:\/[a-z0-9-]+)?\/?$/i,
];

const isPublicCacheRoute = (path) => CACHEABLE_PUBLIC_ROUTES.some((pattern) => pattern.test(path));
const requestKey = (req) => crypto.createHash("sha256").update(req.originalUrl).digest("hex");

const publicResponseCache = async (req, res, next) => {
  if (req.method !== "GET" || !isPublicCacheRoute(req.path)) return next();

  const key = requestKey(req);
  const cached = await cacheGet(key);
  if (cached) {
    res.set("X-Cache", "HIT");
    return res.status(cached.status).json(cached.body);
  }

  res.set("X-Cache", "MISS");
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode === 200) {
      cacheSet(key, { status: res.statusCode, body }, 60).catch(() => {});
    }
    return originalJson(body);
  };
  return next();
};

const invalidatePublicCacheAfterMutation = (req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode >= 200 && res.statusCode < 300) {
      clearPublicCache().catch(() => {});
    }
    return originalJson(body);
  };
  return next();
};

module.exports = { publicResponseCache, invalidatePublicCacheAfterMutation };
