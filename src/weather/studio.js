const { configure, layouts, editions, presets, metrics, reference, original } = require('./config');
const { icons } = require('./icons');
const { displayModel, conditionLabels } = require('./model');
const { renderWeather } = require('./face');
const { example } = require('./sample');

const form = document.getElementById('controls');
const preview = document.getElementById('preview');
const output = document.getElementById('output');
const status = document.getElementById('status');
const pretty = key => key.split('-').map(word => word[0].toUpperCase() + word.slice(1)).join(' ');
const fields = {};
const ranges = {
  temperature: [-30, 55, 1], rain: [0, 100, 1], daylight: [0, 100, 1], glow: [0, 100, 5],
  brightness: [20, 100, 5], roundness: [0, 50, 5],
};
const unitChoices = {
  temperature: ['C', 'F'], windSpeed: ['km/h', 'mph', 'm/s'], precipitation: ['mm', 'in'],
  pressure: ['hPa', 'inHg'], visibility: ['km', 'mi'], timeFormat: ['24h', '12h'],
};
const unitNames = {
  temperature: 'Temperature unit', windSpeed: 'Wind units', precipitation: 'Precipitation units',
  pressure: 'Pressure units', visibility: 'Visibility units', timeFormat: 'Time format',
};
const previewFields = ['condition', 'temperature', 'rain', 'daylight'];

function field(key, title, type, values = [], optionLabel = pretty) {
  const label = document.createElement('label');
  const caption = document.createElement('span');
  caption.textContent = title;
  caption.id = 'label-' + key;
  const input = document.createElement(type === 'select' ? 'select' : 'input');
  input.setAttribute('aria-labelledby', caption.id);
  if (type === 'select') values.forEach(value => input.add(new Option(optionLabel(value), value)));
  else input.type = type;
  if (ranges[key]) [input.min, input.max, input.step] = ranges[key];
  if (type === 'checkbox') label.className = 'toggle';
  label.append(type === 'checkbox' ? input : caption, type === 'checkbox' ? caption : input);
  form.append(label);
  fields[key] = { input, caption, title, label };
}
field('layout', 'Layout', 'select', Object.keys(layouts));
field('condition', 'Preview condition', 'select', Object.keys(icons), key => pretty(conditionLabels[key].toLowerCase()) +
  (key === 'partly-night' ? ' (night)' : ''));
field('temperature', 'Preview temperature', 'range');
field('rain', 'Preview rain probability', 'range');
field('daylight', 'Preview daylight', 'range');
for (const [key, title, values] of [
  ['colorMode', 'Color mode', ['monochrome', 'custom', 'adaptive', 'instrument']],
  ['edition', 'LED edition', Object.keys(editions)], ['preset', 'Illumination', Object.keys(presets)],
  ['forecastMode', 'Forecast', ['hourly', 'daily']], ['thermalHours', 'Thermal hours', ['12', '24']],
  ['gaugeMode', 'Rain gauge', ['ring', 'matrix']],
  ['locationMode', 'Location mode', ['fixed', 'coordinates', 'device']],
]) field(key, title, 'select', values);
field('color', 'Custom hex', 'color');
for (const key of ['glow', 'brightness', 'roundness']) field(key, pretty(key), 'range');
for (const [key, choices] of Object.entries(unitChoices)) field('unit-' + key, unitNames[key], 'select', choices, value => value);
for (const [key, title] of [['name', 'City or display name'], ['latitude', 'Latitude'], ['longitude', 'Longitude'], ['timezone', 'IANA timezone']]) {
  field('location-' + key, title, key === 'latitude' || key === 'longitude' ? 'number' : 'text');
  if (key === 'latitude' || key === 'longitude') fields['location-' + key].input.step = 'any';
}
for (const [key, title] of Object.entries({
  allowCachedLocation: 'Use saved location', showInactivePixels: 'Inactive pixels',
  showLocation: 'Location label', showHighLow: 'High and low', showCondition: 'Condition label',
  showTemperature: 'Temperature label', showFeelsLike: 'Feels like', showRainProbability: 'Rain chance',
  showConditionIcon: 'Condition icon', showDataAge: 'Data timestamp', pureIcon: 'Pure icon',
  showScale: 'Thermal scale', showExtrema: 'Thermal extrema', showTimeLabels: 'Thermal times',
  showSunrise: 'Sunrise', showSunset: 'Sunset', showCountdown: 'Countdown',
  showDaylightDuration: 'Daylight duration', partialSegments: 'Partial rain segments',
  automaticNightMode: 'Automatic Night preset', useDayNightVariants: 'Day and night icons',
})) field(key, title, 'checkbox');
for (let i = 0; i < 4; i++) field('metric' + i, 'Metric ' + (i + 1), 'select', Object.keys(metrics), key => metrics[key]);

const entry = key => fields[key].input;
const value = key => entry(key).value;
function set(key, x) {
  if (entry(key).type === 'checkbox') entry(key).checked = x;
  else entry(key).value = x ?? '';
}

function defaults(layout, resetAll = false) {
  const options = configure(layout);
  for (const [key, val] of Object.entries(options)) {
    if (!(key in fields)) continue;
    if (['glow', 'brightness', 'roundness'].includes(key)) set(key, val * 100);
    else set(key, val);
  }
  options.metrics.forEach((key, i) => set('metric' + i, key));
  if (resetAll) {
    set('condition', 'partly');
    set('temperature', 24);
    set('rain', 70);
    set('daylight', 64);
    set('locationMode', options.location.mode);
    set('allowCachedLocation', options.location.allowCachedLocation);
    for (const key of ['name', 'latitude', 'longitude', 'timezone']) set('location-' + key, options.location[key]);
    for (const [key, val] of Object.entries(options.units)) set('unit-' + key, val);
  }
}

function paint(canvas, options, data, now) {
  const [w, h] = reference[options.family];
  const density = 3;
  canvas.width = w * density;
  canvas.height = h * density;
  canvas.style.aspectRatio = w + ' / ' + h;
  canvas.setAttribute('aria-label', pretty(options.layout) + ' illustrative weather preview');
  const context = canvas.getContext('2d');
  context.scale(density, density);
  context.fillStyle = original.background;
  context.fillRect(0, 0, w, h);
  for (const item of renderWeather(options, displayModel(data, options, now), w, h, density)) {
    context.fillStyle = item.color;
    context.globalAlpha = item.type === 'rect' ? item.alpha : 1;
    if (item.type === 'rect') {
      context.beginPath();
      context.roundRect(item.x, item.y, item.w, item.h, Math.min(item.radius, item.w / 2, item.h / 2));
      context.fill();
    } else {
      context.font = item.size + 'px ui-monospace, monospace';
      context.textAlign = item.align;
      context.textBaseline = 'top';
      const shift = item.align === 'center' ? item.w / 2 : item.align === 'right' ? item.w : 0;
      context.fillText(item.text, item.x + shift, item.y + item.size * 0.13, item.w);
    }
  }
}

function update() {
  const cfg = { location: { mode: value('locationMode'), allowCachedLocation: entry('allowCachedLocation').checked },
    units: {}, metrics: Array.from({ length: 4 }, (_, i) => value('metric' + i)) };
  for (const key of Object.keys(unitChoices)) cfg.units[key] = value('unit-' + key);
  for (const key of ['name', 'timezone', 'latitude', 'longitude']) {
    const val = value('location-' + key);
    if (val.trim()) cfg.location[key] = ['latitude', 'longitude'].includes(key) ? Number(val) : val.trim();
  }
  for (const [key, { input }] of Object.entries(fields)) {
    if (previewFields.includes(key) || key.startsWith('unit-') || key.startsWith('location') ||
        key.startsWith('metric') || key === 'allowCachedLocation') continue;
    cfg[key] = input.type === 'checkbox' ? input.checked :
      ranges[key] ? Number(input.value) / 100 : key === 'thermalHours' ? Number(input.value) : input.value;
  }
  if (cfg.colorMode !== 'custom' || !cfg.color) delete cfg.color;
  const options = configure(cfg);
  const layout = options.layout;
  const solar = ['solstice', 'horizon'].includes(layout);
  const obs = layout === 'observatory';
  const thermal = layout === 'thermal';
  const show = {
    color: cfg.colorMode === 'custom', edition: cfg.colorMode === 'custom',
    forecastMode: layout === 'forecast', thermalHours: thermal, gaugeMode: layout === 'rain-gauge',
    showScale: thermal, showExtrema: thermal, showTimeLabels: thermal,
    partialSegments: layout === 'rain-radar', showConditionIcon: layout === 'rain-radar',
    pureIcon: layout === 'sky', showTemperature: ['sky', 'rain-radar'].includes(layout),
    showRainProbability: ['atmos', 'forecast'].includes(layout), showFeelsLike: ['atmos', 'observatory'].includes(layout),
    showLocation: ['atmos','atmos-mini','forecast','observatory'].includes(layout),
    showHighLow: ['atmos','atmos-mini','forecast','observatory'].includes(layout),
    showCondition: ['atmos','atmos-mini','forecast','observatory','sky'].includes(layout),
    showSunrise: solar || layout === 'atmos', showSunset: solar || layout === 'atmos', showCountdown: solar, showDaylightDuration: solar,
    daylight: solar, 'location-latitude': cfg.location.mode === 'coordinates',
    'location-longitude': cfg.location.mode === 'coordinates', allowCachedLocation: cfg.location.mode === 'device',
  };
  for (let i = 0; i < 4; i++) show['metric' + i] = obs;
  for (const [key, visible] of Object.entries(show)) fields[key].label.hidden = !visible;
  for (const [key, { caption, title }] of Object.entries(fields)) {
    if (ranges[key]) caption.textContent = title + ' · ' + (key === 'temperature'
      ? (cfg.units.temperature === 'F' ? Math.round(value(key) * 1.8 + 32) : value(key)) + '°' + cfg.units.temperature
      : value(key) + '%');
  }
  const { model, now } = example({ icon: value('condition'), temperature: Number(value('temperature')),
    rain: Number(value('rain')), daylight: solar ? Number(value('daylight')) : null });
  preview.style.setProperty('--display-width', options.family === 'medium' ? '470px' : '253px');
  paint(preview, options, model, now);
  output.value = JSON.stringify(cfg);
  status.textContent = '';
}

function reset() { defaults('atmos', true); update(); }
form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('input', event => {
  if (event.target === entry('layout')) defaults(value('layout'));
  if (event.target === entry('preset')) {
    const preset = presets[value('preset')];
    set('glow', preset.glow * 100);
    set('brightness', preset.brightness * 100);
  }
  if (event.target === entry('edition')) set('color', editions[value('edition')]);
  if (event.target === entry('colorMode') && value('colorMode') === 'custom') set('color', editions[value('edition')]);
  update();
});
document.getElementById('reset').addEventListener('click', reset);
document.getElementById('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(output.value);
    status.textContent = 'Copied';
  } catch {
    output.select();
    status.textContent = document.execCommand('copy') ? 'Copied' : 'Configuration selected';
  }
});
for (const layout of Object.keys(layouts)) {
  const figure = document.createElement('figure');
  const canvas = document.createElement('canvas');
  const caption = document.createElement('figcaption');
  caption.textContent = pretty(layout);
  const options = configure(layout);
  const { model, now } = example({ icon: layout === 'sky' ? 'rain' : 'partly' });
  canvas.style.setProperty('--card-width', options.family === 'medium' ? '100%' : '158px');
  paint(canvas, options, model, now);
  figure.append(canvas, caption);
  document.getElementById('gallery').append(figure);
}
reset();
