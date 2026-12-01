const express = require('express');
const axios = require('axios');
const authMiddleware = require('../middleware/authMiddleware');
const { cacheGet, cacheSet } = require('../services/cache.service');

const router = express.Router();
const PROVIDER_URL = 'https://freehoroscopeapi.com/api/v1/get-horoscope';
const SIGNS = new Set([
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
]);
const PERIODS = new Set(['daily', 'weekly', 'monthly']);
const localCache = new Map();

const titleCase = (value) => {
  const normalized = String(value || '').trim().toLowerCase();
  return normalized ? normalized.charAt(0).toUpperCase() + normalized.slice(1) : '';
};

const validDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

const getCached = async (key) => {
  const redisValue = await cacheGet(key);
  if (redisValue) return redisValue;
  const memoryValue = localCache.get(key);
  if (!memoryValue) return null;
  if (memoryValue.expiresAt <= Date.now()) {
    localCache.delete(key);
    return null;
  }
  return memoryValue.value;
};

const setCached = async (key, value, ttlSeconds) => {
  localCache.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  await cacheSet(key, value, ttlSeconds);
};

router.get('/', authMiddleware.authMiddleware, async (req, res) => {
  const sign = titleCase(req.query.sign);
  const period = String(req.query.period || '').trim().toLowerCase();
  const requestedDate = String(req.query.date || '').trim();

  if (!SIGNS.has(sign) || !PERIODS.has(period) || !validDate(requestedDate)) {
    return res.status(400).json({
      success: false,
      message: 'A valid zodiac sign, period, and date are required',
    });
  }

  const cacheKey = `horoscope:v2:${requestedDate}:${period}:${sign.toLowerCase()}`;
  const cached = await getCached(cacheKey);
  if (cached) return res.json({ success: true, forecast: cached, cached: true });

  try {
    const response = await axios.get(`${PROVIDER_URL}/${period}`, {
      timeout: 12000,
      params: {
        sign: sign.toLowerCase(),
        ...(period === 'daily' ? { day: 'TODAY' } : {}),
      },
      headers: {
        Accept: 'application/json',
        'User-Agent': 'SoulToConnect/1.0',
      },
    });

    const providerData = response.data?.data;
    const text = String(providerData?.horoscope || '').trim();
    if (!text) throw new Error('The horoscope provider returned an empty reading');

    const forecast = {
      sign: titleCase(providerData.sign) || sign,
      period: String(providerData.period || period).toLowerCase(),
      date: validDate(String(providerData.date || '')) ? providerData.date : requestedDate,
      text: text.slice(0, 5000),
      retrievedAt: new Date().toISOString(),
      source: 'FreeHoroscopeAPI',
      sourceUrl: 'https://freehoroscopeapi.com',
    };
    const ttlSeconds = period === 'daily' ? 21600 : period === 'weekly' ? 43200 : 86400;
    await setCached(cacheKey, forecast, ttlSeconds);
    return res.json({ success: true, forecast, cached: false });
  } catch (error) {
    console.error('HOROSCOPE PROVIDER ERROR:', error.response?.data || error.message);
    return res.status(502).json({
      success: false,
      message: 'The horoscope provider is temporarily unavailable. Please try again shortly.',
    });
  }
});

module.exports = router;
