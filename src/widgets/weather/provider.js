const { defaultLocation } = require('./config');

const minute = 60000;
const fresh = 30 * minute;
const maxAge = 6 * 60 * minute;
const isNumber = Number.isFinite;
const field = value => isNumber(value) ? value : null;
const probability = value => isNumber(value) && value >= 0 && value <= 100 ? Math.round(value) : null;
const epoch = value => isNumber(value) && value > 0 ? value * 1000 : null;

function timezone(value) {
  if (typeof value !== 'string') return null;
  try { return new Intl.DateTimeFormat('en-GB', { timeZone: value }).resolvedOptions().timeZone; }
  catch { return null; }
}

function dateKey(instant, zone) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(instant);
  const fields = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return fields.year + '-' + fields.month + '-' + fields.day;
}

function condition(code, day = true) {
  if (code === 0 || code === 1) return day ? 'sun' : 'moon';
  if (code === 2) return day ? 'partly' : 'partly-night';
  if (code === 3) return 'cloud';
  if ([45, 48].includes(code)) return 'fog';
  if ([51, 53, 55, 56, 57].includes(code)) return 'drizzle';
  if ([61, 63, 66, 80, 81].includes(code)) return 'rain';
  if ([65, 67, 82].includes(code)) return 'heavy';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow';
  if ([95, 96, 99].includes(code)) return 'storm';
  return 'unknown';
}

function coords(value) {
  return Boolean(value && isNumber(value.latitude) && Math.abs(value.latitude) <= 90 &&
    isNumber(value.longitude) && Math.abs(value.longitude) <= 180);
}

function query(base, args) {
  return base + '?' + Object.entries(args).map(([key, value]) => key + '=' + encodeURIComponent(value)).join('&');
}

function forecastURL(location) {
  return query('https://api.open-meteo.com/v1/forecast', {
    latitude: location.latitude, longitude: location.longitude, timezone: location.timezone || 'auto',
    timeformat: 'unixtime', forecast_days: 7,
    temperature_unit: 'celsius', wind_speed_unit: 'kmh', precipitation_unit: 'mm',
    current: 'temperature_2m,apparent_temperature,weather_code,is_day,relative_humidity_2m,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,surface_pressure',
    hourly: 'temperature_2m,weather_code,is_day,precipitation_probability,precipitation,visibility',
    daily: 'temperature_2m_max,temperature_2m_min,weather_code,sunrise,sunset,uv_index_max,daylight_duration',
  });
}

function normalize(raw, location, now) {
  const zone = raw && timezone(raw.timezone);
  if (!zone || raw.error) throw new Error('Invalid forecast response');
  const c = raw.current || {};
  const h = raw.hourly || {};
  const d = raw.daily || {};
  const at = (block, key, i) => block[key] && block[key][i];
  const rows = (block, fn) => Array.isArray(block.time)
    ? Array.from(new Map(block.time.map((time, i) => [epoch(time), i]).filter(([time]) => time !== null)))
      .sort(([a], [b]) => a - b).map(([time, i]) => fn(time, i)) : [];
  const hourly = rows(h, (time, i) => ({
    time, temperature: field(at(h, 'temperature_2m', i)),
    icon: condition(at(h, 'weather_code', i), at(h, 'is_day', i) !== 0),
    precipitationProbability: probability(at(h, 'precipitation_probability', i)),
    precipitationAmount: field(at(h, 'precipitation', i)),
    visibility: field(at(h, 'visibility', i)),
  }));
  const daily = rows(d, (time, i) => {
    const sunrise = epoch(at(d, 'sunrise', i));
    const sunset = epoch(at(d, 'sunset', i));
    return {
      time, date: dateKey(time, zone),
      high: field(at(d, 'temperature_2m_max', i)), low: field(at(d, 'temperature_2m_min', i)),
      icon: condition(at(d, 'weather_code', i)), sunrise, sunset,
      uvIndexMax: field(at(d, 'uv_index_max', i)), daylightDuration: field(at(d, 'daylight_duration', i)),
    };
  });
  const current = {
    time: epoch(c.time), temperature: field(c.temperature_2m), feelsLike: field(c.apparent_temperature),
    icon: condition(c.weather_code, c.is_day !== 0), isDay: c.is_day === 0 ? false : c.is_day === 1 ? true : null,
    humidity: probability(c.relative_humidity_2m), cloudCover: probability(c.cloud_cover),
    windSpeed: field(c.wind_speed_10m), windDirection: field(c.wind_direction_10m),
    windGusts: field(c.wind_gusts_10m), pressure: field(c.surface_pressure),
    visibility: hourly.filter(row => row.time <= (epoch(c.time) || now)).slice(-1)[0]?.visibility ?? null,
  };
  const useful = current.temperature !== null || current.icon !== 'unknown' ||
    [current.humidity, current.windSpeed, current.feelsLike, current.pressure].some(isNumber) ||
    hourly.some(row => isNumber(row.temperature) || isNumber(row.precipitationProbability)) ||
    daily.some(row => isNumber(row.high) || isNumber(row.sunrise));
  if (!useful) throw new Error('No usable weather values');
  return { location: { name: location.name, timezone: zone }, current, hourly, daily, fetchedAt: now };
}

async function resolveLocation(options, io, now) {
  const requested = options.location;
  let point;
  let cachedLocation = false;
  if (requested.mode === 'device') {
    try {
      const value = await io.location();
      if (!coords(value)) throw new Error('Invalid device coordinates');
      point = { latitude: Math.round(value.latitude * 100) / 100, longitude: Math.round(value.longitude * 100) / 100 };
      if (requested.allowCachedLocation) io.write('device-location', { ...point, fetchedAt: now });
    } catch {
      const saved = requested.allowCachedLocation ? io.read('device-location') : null;
      if (!coords(saved) || !isNumber(saved.fetchedAt) || now - saved.fetchedAt < 0 ||
          now - saved.fetchedAt > maxAge) return null;
      point = saved;
      cachedLocation = true;
    }
    point = { ...point, name: requested.name || 'CURRENT LOCATION' };
  } else if (requested.mode === 'coordinates' || requested.latitude != null || requested.longitude != null) {
    if (!coords(requested)) return null;
    point = { latitude: requested.latitude, longitude: requested.longitude, name: requested.name || 'FIXED LOCATION' };
  } else if (!requested.name || /^bengaluru$/i.test(requested.name)) {
    point = defaultLocation;
  } else {
    const key = 'city-' + requested.name.toLowerCase();
    point = io.read(key);
    if (!coords(point)) {
      const result = await io.request(query('https://geocoding-api.open-meteo.com/v1/search', {
        name: requested.name, count: 1, language: 'en', format: 'json',
      }));
      const match = result?.results?.[0];
      if (!coords(match)) return null;
      point = { latitude: match.latitude, longitude: match.longitude, name: match.name || requested.name };
      io.write(key, point);
    }
  }
  return { ...point, cachedLocation, timezone: timezone(requested.timezone),
    invalidTimezone: requested.timezone !== 'auto' && !timezone(requested.timezone) };
}

async function getWeather(options, io, now) {
  let location;
  try { location = await resolveLocation(options, io, now); }
  catch { return { state: 'unavailable' }; }
  if (!location) return { state: 'location' };
  const key = ['forecast-v1', location.latitude, location.longitude, location.timezone || 'auto'].join('/');
  const flags = { cachedLocation: location.cachedLocation, invalidTimezone: location.invalidTimezone };
  const cached = io.read(key);
  const age = cached && isNumber(cached.fetchedAt) ? now - cached.fetchedAt : Infinity;
  const usable = cached && age >= 0 && age <= maxAge && cached.current &&
    Array.isArray(cached.hourly) && Array.isArray(cached.daily) && timezone(cached.location?.timezone);
  const withName = model => ({ ...model, location: { ...model.location, name: location.name } });
  if (usable && age < fresh) return { ...withName(cached), ...flags, state: 'fresh', cached: true };
  try {
    const result = normalize(await io.request(forecastURL(location)), location, io.now ? io.now() : now);
    io.write(key, result);
    return { ...result, ...flags, state: 'fresh' };
  } catch {
    return usable ? { ...withName(cached), ...flags, state: 'stale', cached: true } :
      { ...flags, state: 'unavailable' };
  }
}

module.exports = { condition, coords, dateKey, forecastURL, normalize, getWeather, timezone };
