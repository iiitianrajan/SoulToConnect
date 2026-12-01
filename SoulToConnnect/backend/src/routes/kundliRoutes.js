const express = require('express');
const axios = require('axios');
const rateLimit = require('express-rate-limit');
const authMiddleware = require('../middleware/authMiddleware');
const { cacheGet, cacheSet } = require('../services/cache.service');

const router = express.Router();
const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const PLANETARY_URL = 'https://freehoroscopeapi.com/api/v1/planetary-positions';
const MILAN_URL = 'https://api.divinenakshatra.com/v1/milan.json';
const localCache = new Map();

const kundliLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 80,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many calculation requests. Please try again shortly.' },
});

router.use(authMiddleware.authMiddleware, kundliLimiter);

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

const isValidTimeZone = (timeZone) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format();
    return true;
  } catch {
    return false;
  }
};

const partsForZone = (date, timeZone) => Object.fromEntries(
  new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
    .filter(({ type }) => type !== 'literal')
    .map(({ type, value }) => [type, Number(value)]),
);

const zonedLocalToUtc = ({ year, month, day, hour, minute }, timeZone) => {
  const requestedAsUtc = Date.UTC(year, month - 1, day, hour, minute, 0);
  let candidate = requestedAsUtc;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const shown = partsForZone(new Date(candidate), timeZone);
    const shownAsUtc = Date.UTC(
      shown.year, shown.month - 1, shown.day, shown.hour, shown.minute, shown.second,
    );
    candidate += requestedAsUtc - shownAsUtc;
  }

  const verified = partsForZone(new Date(candidate), timeZone);
  if (
    verified.year !== year || verified.month !== month || verified.day !== day
    || verified.hour !== hour || verified.minute !== minute
  ) {
    throw new Error('This local time does not exist in the selected timezone (daylight-saving transition).');
  }
  return new Date(candidate);
};

const normalizeLocation = (location) => {
  const name = String(location?.name || '').trim();
  const country = String(location?.country || '').trim();
  const timezone = String(location?.timezone || '').trim();
  const latitude = Number(location?.latitude);
  const longitude = Number(location?.longitude);

  if (
    !name || !country || !isValidTimeZone(timezone)
    || !Number.isFinite(latitude) || latitude < -90 || latitude > 90
    || !Number.isFinite(longitude) || longitude < -180 || longitude > 180
  ) {
    throw new Error('Select a valid birth location from the search results.');
  }

  return { name: name.slice(0, 120), country: country.slice(0, 120), latitude, longitude, timezone };
};

const normalizePerson = (person) => {
  const name = String(person?.name || '').trim();
  const gender = String(person?.gender || 'Not specified').trim().slice(0, 30);
  const date = String(person?.date || '').trim();
  const time = String(person?.time || '').trim();
  if (!name || name.length > 100) throw new Error('Enter a valid name.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    throw new Error('Enter a valid birth date and time.');
  }

  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const dateCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    year < 1900 || year > 2052 || month < 1 || month > 12 || day < 1 || day > 31
    || dateCheck.getUTCFullYear() !== year || dateCheck.getUTCMonth() !== month - 1
    || dateCheck.getUTCDate() !== day || hour < 0 || hour > 23 || minute < 0 || minute > 59
  ) {
    throw new Error('Birth dates must be valid and between 1900 and 2052.');
  }

  const location = normalizeLocation(person.location);
  const instant = zonedLocalToUtc({ year, month, day, hour, minute }, location.timezone);
  if (instant.getTime() > Date.now()) throw new Error('Birth date and time cannot be in the future.');
  return { name: name.slice(0, 100), gender, date, time, location, instant };
};

const calculateChart = async (person) => {
  const roundedLatitude = Number(person.location.latitude.toFixed(5));
  const roundedLongitude = Number(person.location.longitude.toFixed(5));
  const datetime = person.instant.toISOString();
  const cacheKey = `kundli:chart:v1:${datetime}:${roundedLatitude}:${roundedLongitude}`;
  let providerData = await getCached(cacheKey);

  if (!providerData) {
    const response = await axios.get(PLANETARY_URL, {
      timeout: 15000,
      params: { datetime, zodiac: 'sidereal', lat: roundedLatitude, lng: roundedLongitude },
      headers: { Accept: 'application/json', 'User-Agent': 'SoulToConnect/1.0' },
    });
    providerData = response.data;
    if (!providerData?.bodies?.moon || !Number.isFinite(providerData.bodies.moon.longitude)) {
      throw new Error('The astronomy provider returned an incomplete calculation.');
    }
    await setCached(cacheKey, providerData, 30 * 24 * 60 * 60);
  }

  const bodies = Object.entries(providerData.bodies).map(([key, body]) => ({
    key,
    name: key.charAt(0).toUpperCase() + key.slice(1),
    type: body.type,
    sign: body.sign,
    longitude: body.longitude,
    degreesInSign: body.degrees_in_sign,
    latitude: body.latitude,
    longitudeSpeed: body.longitude_speed,
    retrograde: Boolean(body.retrograde),
    nakshatra: body.nakshatra || null,
    pada: body.pada || null,
  }));

  const moon = bodies.find((body) => body.key === 'moon');
  const providerAyanamsa = providerData.ayanamsa;
  const ayanamsa = providerAyanamsa && typeof providerAyanamsa === 'object'
    ? {
      name: String(providerAyanamsa.name || 'Lahiri'),
      model: String(providerAyanamsa.model || ''),
      degrees: Number.isFinite(Number(providerAyanamsa.degrees))
        ? Number(providerAyanamsa.degrees)
        : null,
    }
    : {
      name: String(providerAyanamsa || 'Lahiri'),
      model: '',
      degrees: null,
    };
  return {
    person: {
      name: person.name,
      gender: person.gender,
      date: person.date,
      time: person.time,
      location: person.location,
      utcInstant: datetime,
    },
    moon: {
      sign: moon.sign,
      longitude: moon.longitude,
      degreesInSign: moon.degreesInSign,
      nakshatra: moon.nakshatra,
      pada: moon.pada,
    },
    bodies,
    calculation: {
      zodiac: providerData.zodiac || 'sidereal',
      ayanamsa,
      nodeConvention: providerData.node_convention || 'mean',
      referenceFrame: providerData.reference_frame || 'geocentric',
      engine: providerData.engine || 'Swiss Ephemeris',
    },
    source: { name: 'FreeHoroscopeAPI', url: 'https://freehoroscopeapi.com/docs' },
  };
};

const getMilanTable = async () => {
  const cacheKey = 'kundli:milan-table:v1';
  const cached = await getCached(cacheKey);
  if (cached) return cached;
  const response = await axios.get(MILAN_URL, {
    timeout: 15000,
    headers: { Accept: 'application/json', 'User-Agent': 'SoulToConnect/1.0' },
  });
  const table = response.data;
  if (!Array.isArray(table?.parts) || !Array.isArray(table?.kootas) || !Array.isArray(table?.scores)) {
    throw new Error('The matching provider returned an incomplete table.');
  }
  await setCached(cacheKey, table, 7 * 24 * 60 * 60);
  return table;
};

const partIndexForLongitude = (parts, rawLongitude) => {
  const longitude = ((Number(rawLongitude) % 360) + 360) % 360;
  return parts.findIndex((part, index) => (
    longitude >= part.from_deg && (longitude < part.to_deg || (index === parts.length - 1 && longitude <= 360))
  ));
};

router.get('/locations', async (req, res) => {
  const query = String(req.query.q || '').trim();
  if (query.length < 2 || query.length > 100) {
    return res.status(400).json({ success: false, message: 'Enter at least two characters to search for a city.' });
  }

  const cacheKey = `kundli:location:v1:${query.toLowerCase()}`;
  try {
    let locations = await getCached(cacheKey);
    if (!locations) {
      const response = await axios.get(GEOCODING_URL, {
        timeout: 10000,
        params: { name: query, count: 8, language: 'en', format: 'json' },
        headers: { Accept: 'application/json', 'User-Agent': 'SoulToConnect/1.0' },
      });
      locations = (response.data?.results || []).map((item) => ({
        id: item.id,
        name: item.name,
        admin1: item.admin1 || '',
        country: item.country,
        countryCode: item.country_code,
        latitude: item.latitude,
        longitude: item.longitude,
        timezone: item.timezone,
      })).filter((item) => item.name && item.country && item.timezone);
      await setCached(cacheKey, locations, 24 * 60 * 60);
    }
    return res.json({ success: true, locations });
  } catch (error) {
    console.error('KUNDLI GEOCODING ERROR:', error.response?.data || error.message);
    return res.status(502).json({ success: false, message: 'Location search is temporarily unavailable.' });
  }
});

router.post('/chart', async (req, res) => {
  try {
    const person = normalizePerson(req.body?.person);
    const chart = await calculateChart(person);
    return res.json({ success: true, chart, stored: false });
  } catch (error) {
    const clientError = !error.response && /^(Enter|Select|Birth|This local time)/.test(error.message);
    if (!clientError) console.error('KUNDLI CHART ERROR:', error.response?.data || error.message);
    return res.status(clientError ? 400 : 502).json({
      success: false,
      message: clientError ? error.message : 'Birth-position calculation is temporarily unavailable.',
    });
  }
});

router.post('/match', async (req, res) => {
  try {
    const partner1 = normalizePerson(req.body?.partner1);
    const partner2 = normalizePerson(req.body?.partner2);
    const [chart1, chart2, table] = await Promise.all([
      calculateChart(partner1),
      calculateChart(partner2),
      getMilanTable(),
    ]);

    const partner1Part = partIndexForLongitude(table.parts, chart1.moon.longitude);
    const partner2Part = partIndexForLongitude(table.parts, chart2.moon.longitude);
    if (partner1Part < 0 || partner2Part < 0) throw new Error('Moon position could not be mapped to the matching table.');

    // The source table is directional: rows are Partner 2 (bride), columns are Partner 1 (groom).
    const cell = table.scores?.[partner2Part]?.[partner1Part];
    if (!Array.isArray(cell) || cell[0] === null || !Array.isArray(cell[1])) {
      return res.status(422).json({
        success: false,
        message: 'This traditional pairing is marked as an open cell in the source table and has no published score.',
      });
    }

    const components = table.kootas.map((koota, index) => ({
      key: koota.key,
      name: koota.name,
      score: cell[1][index],
      maximum: koota.max,
    }));
    return res.json({
      success: true,
      match: {
        partner1: chart1,
        partner2: chart2,
        score: cell[0],
        maximum: table.max || 36,
        components,
        convention: 'Directional Ashtakoota table: Partner 2 row × Partner 1 column',
        source: { name: 'Divine Nakshatra API', url: MILAN_URL },
        disclaimer: 'Ashtakoota is a traditional interpretive system, not a scientific prediction of relationship success.',
      },
      stored: false,
    });
  } catch (error) {
    const clientError = !error.response && /^(Enter|Select|Birth|This local time)/.test(error.message);
    if (!clientError) console.error('KUNDLI MATCH ERROR:', error.response?.data || error.message);
    return res.status(clientError ? 400 : 502).json({
      success: false,
      message: clientError ? error.message : 'Kundli matching is temporarily unavailable.',
    });
  }
});

module.exports = router;

