const { resolveTheme } = require('../../themes/resolver');
const { owns: hasTheme } = require('../../themes/contract');
const { original, editions, presets } = require('../../themes/original');
const { reference } = require('../../rendering/frames');

const layouts = {
  atmos: { id: 'TW-M01', family: 'medium' },
  forecast: { id: 'TW-M02', family: 'medium' },
  thermal: { id: 'TW-M03', family: 'medium' },
  'rain-radar': { id: 'TW-M04', family: 'medium', colorMode: 'instrument' },
  solstice: { id: 'TW-M05', family: 'medium', colorMode: 'instrument' },
  observatory: { id: 'TW-M06', family: 'medium', showFeelsLike: true },
  'atmos-mini': { id: 'TW-S01', family: 'small', showCondition: false },
  sky: { id: 'TW-S02', family: 'small', colorMode: 'adaptive' },
  'rain-gauge': { id: 'TW-S03', family: 'small', colorMode: 'instrument' },
  horizon: { id: 'TW-S04', family: 'small', colorMode: 'instrument' },
};
const metrics = {
  precipitationProbability: 'RAIN / 1H', humidity: 'HUMIDITY', windSpeed: 'WIND',
  uvIndexMax: 'UV MAX', pressure: 'PRESSURE', cloudCover: 'CLOUD COVER',
  sunrise: 'SUNRISE', sunset: 'SUNSET', windGusts: 'GUSTS', visibility: 'VISIBILITY',
  precipitationAmount: 'PRECIP / 1H',
};
const defaultMetrics = Object.keys(metrics).slice(0, 4);
const defaultLayouts = { small: 'atmos-mini', medium: 'atmos' };
const defaultLocation = { name: 'Bengaluru', latitude: 12.97, longitude: 77.59 };
const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const record = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};

function configure(input, widgetFamily, catalog) {
  let raw = input;
  if (typeof input === 'string') {
    const text = input.trim();
    if (own(layouts, text)) raw = { layout: text };
    else {
      try { raw = JSON.parse(text); } catch { raw = {}; }
    }
  }
  const value = record(raw);
  const theme = resolveTheme(hasTheme(value, 'theme') ? value.theme : undefined, catalog);
  const { editions, presets, tokens } = theme;
  const family = own(defaultLayouts, widgetFamily) ? widgetFamily :
    (own(layouts, value.layout) ? layouts[value.layout].family : 'medium');
  const layout = own(layouts, value.layout) && layouts[value.layout].family === family
    ? value.layout : defaultLayouts[family];
  const local = layouts[layout];
  const solarLayout = ['solstice', 'horizon'].includes(layout);
  const location = record(value.location);
  const units = record(value.units);
  const preset = own(presets, value.preset) ? value.preset : 'soft-glow';
  const edition = own(editions, value.edition) ? value.edition : 'white';
  const pick = (v, list, fallback) => list.includes(v) ? v : fallback;
  const number = (v, fallback, min, max) => Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;
  const flag = (key, fallback) => typeof value[key] === 'boolean' ? value[key] : fallback;
  const text = (v, max = 80) => typeof v === 'string' ? v.trim().slice(0, max) : '';
  const pickedMetrics = Array.isArray(value.metrics) ? Array.from(new Set(value.metrics.filter(key =>
    typeof key === 'string' && own(metrics, key)))).slice(0, 4) : [];
  return {themeId:theme.id,theme,
    layout, family, preset, edition,
    color: typeof value.color === 'string' && /^#[0-9a-f]{6}$/i.test(value.color) ? value.color : editions[edition],
    colorMode: pick(value.colorMode, ['monochrome', 'custom', 'adaptive', 'instrument'],
      own(editions, value.edition) && edition !== 'white' ? 'custom' : local.colorMode || 'monochrome'),
    glow: number(value.glow, presets[preset].glow, 0, 1),
    brightness: number(value.brightness, presets[preset].brightness, 0.2, 1),
    roundness: number(value.roundness, tokens.roundness, 0, 0.5),
    automaticNightMode: flag('automaticNightMode', false),
    useDayNightVariants: flag('useDayNightVariants', true),
    showInactivePixels: flag('showInactivePixels', true),
    showLocation: flag('showLocation', true), showTemperature: flag('showTemperature', layout !== 'rain-radar'),
    showCondition: flag('showCondition', local.showCondition !== false),
    showHighLow: flag('showHighLow', true), showFeelsLike: flag('showFeelsLike', local.showFeelsLike === true),
    showRainProbability: flag('showRainProbability', false), showConditionIcon: flag('showConditionIcon', layout !== 'rain-radar'),
    showDataAge: flag('showDataAge', false), showScale: flag('showScale', true),
    showExtrema: flag('showExtrema', true), showTimeLabels: flag('showTimeLabels', true),
    showSunrise: flag('showSunrise', solarLayout), showSunset: flag('showSunset', solarLayout),
    showCountdown: flag('showCountdown', true), showDaylightDuration: flag('showDaylightDuration', false),
    pureIcon: flag('pureIcon', false), partialSegments: flag('partialSegments', false),
    forecastMode: pick(value.forecastMode, ['hourly', 'daily'], 'hourly'),
    thermalHours: pick(value.thermalHours, [12, 24], 12),
    gaugeMode: pick(value.gaugeMode, ['ring', 'matrix'], 'ring'),
    metrics: pickedMetrics.length ? pickedMetrics.concat(defaultMetrics.filter(key => !pickedMetrics.includes(key))).slice(0, 4) : defaultMetrics,
    location: {
      mode: pick(location.mode, ['fixed', 'device', 'coordinates'], 'fixed'),
      name: text(location.name), latitude: location.latitude, longitude: location.longitude,
      timezone: text(location.timezone) || 'auto', allowCachedLocation: location.allowCachedLocation !== false,
    },
    units: {
      temperature: pick(units.temperature, ['C', 'F'], 'C'),
      windSpeed: pick(units.windSpeed, ['km/h', 'mph', 'm/s'], 'km/h'),
      precipitation: pick(units.precipitation, ['mm', 'in'], 'mm'),
      pressure: pick(units.pressure, ['hPa', 'inHg'], 'hPa'),
      visibility: pick(units.visibility, ['km', 'mi'], 'km'),
      timeFormat: pick(units.timeFormat, ['12h', '24h'], '24h'),
    },
  };
}

module.exports = { configure, layouts, metrics, defaultLocation, original, editions, presets, reference };
