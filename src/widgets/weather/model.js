const { dateKey } = require('./provider');

const conditionLabels = {
  sun: 'CLEAR', cloud: 'OVERCAST', rain: 'RAIN', moon: 'CLEAR NIGHT', partly: 'PARTLY CLOUDY',
  storm: 'THUNDERSTORM', snow: 'SNOW', fog: 'FOG', wind: 'WIND', heavy: 'HEAVY RAIN',
  drizzle: 'DRIZZLE', unknown: 'UNKNOWN', 'partly-night': 'PARTLY CLOUDY',
};
const valid = Number.isFinite;
const hour = 3600000;
const day = 24 * hour;
const dash = '—';
const clamp = value => Math.max(0, Math.min(1, value));

function forecastSlots(hourly, now, count, zone = 'UTC') {
  const localMinute = Number(new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, hour: 'numeric', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(now)).find(part => part.type === 'minute').value);
  const first = Math.floor(now / 60000) * 60000 + (60 - localMinute) * 60000;
  const byTime = new Map(hourly.map(row => [row.time, row]));
  return Array.from({ length: count }, (_, i) => {
    const time = first + i * hour;
    return byTime.get(time) || { time, icon: 'unknown' };
  });
}

function solarCycle(today, tomorrow, now) {
  const rise = today.sunrise;
  const set = today.sunset;
  if (!valid(rise) || !valid(set) || set <= rise) return null;
  const before = now < rise;
  const after = now >= set;
  const event = before ? rise : after ? tomorrow?.sunrise : set;
  return {
    progress: clamp((now - rise) / (set - rise)),
    event: valid(event) && event > now ? event : null,
    target: before || after ? 'SUNRISE' : 'SUNSET',
    duration: set - rise,
  };
}

function scaleFor(values, convert) {
  const finite = values.filter(point => valid(point.temperature));
  if (!finite.length) return null;
  const lowest = finite.reduce((a, b) => b.temperature < a.temperature ? b : a);
  const highest = finite.reduce((a, b) => b.temperature > a.temperature ? b : a);
  const lo = Math.floor(convert(lowest.temperature)) - 1;
  const hi = Math.ceil(convert(highest.temperature)) + 1;
  return {
    low: lo, high: hi, lowest, highest,
    steps: values.map(point => valid(point.temperature) ? Math.round(10 * clamp((convert(point.temperature) - lo) / (hi - lo))) : null),
  };
}

function duration(ms) {
  if (!valid(ms)) return dash;
  const minutes = Math.max(0, Math.ceil(ms / 60000));
  return Math.floor(minutes / 60) + 'H ' + String(minutes % 60).padStart(2, '0') + 'M';
}

function displayModel(data, options, now) {
  const current = data.current || {};
  const zone = data.location?.timezone || 'UTC';
  const todayKey = dateKey(now, zone);
  const byDay = new Map((data.daily || []).map(row => [row.date, row]));
  const today = byDay.get(todayKey) || {};
  const nextDayKey = i => new Date(Date.parse(todayKey + 'T00:00:00Z') + i * day).toISOString().slice(0, 10);
  const daily = Array.from({ length: 5 }, (_, i) => {
    const date = nextDayKey(i + 1);
    return byDay.get(date) || { date, icon: 'unknown' };
  });
  const hours = forecastSlots(data.hourly || [], now, options.layout === 'thermal' ? options.thermalHours : 6, zone);
  const next = hours[0];
  const solar = solarCycle(today, daily[0], now);
  const convert = value => options.units.temperature === 'F' ? value * 9 / 5 + 32 : value;
  const number = value => valid(value) ? String(Math.round(value)) : dash;
  const temperature = value => valid(value) ? number(convert(value)) : dash;
  const tempLabel = value => valid(value) ? temperature(value) + '°' : dash;
  const percent = value => valid(value) ? number(value) + '%' : dash;
  const time = value => valid(value) ? new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: options.units.timeFormat === '12h' ? 'h12' : 'h23',
  }).format(value).toUpperCase() : dash;
  const weekday = date => new Intl.DateTimeFormat('en-GB', {
    weekday: 'short', timeZone: 'UTC',
  }).format(new Date(date + 'T00:00:00Z')).toUpperCase();
  const icon = id => options.useDayNightVariants ? id || 'unknown' :
    id === 'moon' ? 'sun' : id === 'partly-night' ? 'partly' : id || 'unknown';
  const currentIcon = icon(current.icon);
  const range = valid(current.temperature) && valid(today.low) && valid(today.high) && today.high >= today.low
    ? today.high === today.low ? 0.5 : clamp((current.temperature - today.low) / (today.high - today.low)) : null;
  const compass = valid(current.windDirection) ? ['N','NE','E','SE','S','SW','W','NW'][
    Math.round(((current.windDirection % 360 + 360) % 360) / 45) % 8] : '';
  const unitValue = (value, unit, factor, decimals = 0) => valid(value)
    ? (value * factor).toFixed(decimals) + ' ' + unit : dash;
  const wind = value => unitValue(value, options.units.windSpeed,
    { 'km/h': 1, mph: 0.621371, 'm/s': 1 / 3.6 }[options.units.windSpeed]);
  const metricValues = {
    precipitationProbability: percent(next.precipitationProbability), humidity: percent(current.humidity),
    windSpeed: wind(current.windSpeed) + (valid(current.windSpeed) && compass ? ' ' + compass : ''),
    windGusts: wind(current.windGusts), uvIndexMax: number(today.uvIndexMax),
    pressure: options.units.pressure === 'inHg' ? unitValue(current.pressure, 'inHg', 0.02953, 2) : unitValue(current.pressure, 'hPa', 1),
    visibility: options.units.visibility === 'mi' ? unitValue(current.visibility, 'mi', 0.000621371, 1) : unitValue(current.visibility, 'km', 0.001, 1),
    cloudCover: percent(current.cloudCover), sunrise: time(today.sunrise), sunset: time(today.sunset),
    precipitationAmount: options.units.precipitation === 'in' ? unitValue(next.precipitationAmount, 'in', 1 / 25.4, 2) : unitValue(next.precipitationAmount, 'mm', 1, 1),
  };
  const solarNeedsData = !solar || (options.showCountdown && solar.event === null);
  const missingForecast = options.forecastMode === 'daily'
    ? daily.some(row => !valid(row.high) || !valid(row.low) || row.icon === 'unknown')
    : hours.some(row => !valid(row.temperature) || row.icon === 'unknown');
  const missingCurrent = (options.showTemperature && !valid(current.temperature)) ||
    ((options.showCondition || options.showConditionIcon) && currentIcon === 'unknown');
  const missingRange = options.showHighLow && (!valid(today.high) || !valid(today.low));
  const missingOptional = (options.showRainProbability && !valid(next.precipitationProbability)) ||
    (options.showFeelsLike && !valid(current.feelsLike));
  const partial = {
    atmos: missingCurrent || missingRange || missingOptional ||
      (options.showSunrise && !valid(today.sunrise)) || (options.showSunset && !valid(today.sunset)),
    'atmos-mini': missingCurrent || missingRange,
    sky: options.pureIcon ? currentIcon === 'unknown' : missingCurrent,
    forecast: missingCurrent || missingRange || missingForecast || missingOptional,
    thermal: !valid(current.temperature) || hours.some(row => !valid(row.temperature)),
    'rain-radar': hours.some(row => !valid(row.precipitationProbability)) ||
      (options.showConditionIcon && currentIcon === 'unknown') ||
      (options.showTemperature && !valid(current.temperature)),
    'rain-gauge': !valid(next.precipitationProbability),
    solstice: solarNeedsData, horizon: solarNeedsData,
    observatory: missingCurrent || missingRange || missingOptional || options.metrics.some(key => metricValues[key] === dash),
  }[options.layout];
  const age = valid(data.fetchedAt) ? Math.max(0, Math.floor((now - data.fetchedAt) / 60000)) : null;
  const status = [];
  if (data.state === 'location') status.push('LOCATION REQUIRED');
  else if (data.state === 'unavailable') status.push('DATA UNAVAILABLE');
  else {
    if (data.state === 'stale' || data.cachedLocation) status.push('CACHED' + (age !== null ? ' / ' + age + 'M AGO' : ''));
    if (data.cachedLocation) status.push('SAVED LOCATION');
    if (data.invalidTimezone) status.push('TIMEZONE AUTO');
    if (partial) status.push('PARTIAL DATA');
    if (options.showDataAge && data.state !== 'stale' && age !== null) {
      status.push(valid(current.time) ? 'MODEL ' + time(current.time) : (data.cached ? 'CACHE ' : 'FETCH ') + age + 'M AGO');
    }
  }

  return {
    current, currentIcon, today, next, hours, daily, solar, status, range, compass, illustrative: data.illustrative === true,
    location: data.location?.name || 'WEATHER', temperature, tempLabel, time, weekday, percent,
    metrics: metricValues, icon, chart: scaleFor(hours, convert),
    themeNight: options.automaticNightMode && current.isDay === false,
    countdown: solar && valid(solar.event) ? duration(solar.event - now) : dash,
    daylight: solar ? duration(solar.duration) : dash,
  };
}

module.exports = { conditionLabels, forecastSlots, solarCycle, scaleFor, displayModel };
