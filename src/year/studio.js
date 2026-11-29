const { configure, layouts, editions, presets, reference, original } = require('./config');
const { calendar } = require('./calendar');
const { renderYear } = require('./face');

const form = document.getElementById('controls');
const preview = document.getElementById('preview');
const output = document.getElementById('output');
const status = document.getElementById('status');
const pretty = key => String(key).split('-').map(word => word[0].toUpperCase() + word.slice(1)).join(' ');
const fields = {};
const ranges = { glow: [0, 100, 5], brightness: [20, 100, 5], roundness: [0, 50, 5] };
const toggles = {
  showInactivePixels: 'Inactive pixels', reduceDenseGridGlow: 'Reduce dense-grid glow',
  showHeader: 'Header', showFooter: 'Footer', showYear: 'Year label',
  showDayNumber: 'Day number', showPercentage: 'Percentage', showCompletedDays: 'Completed days',
  showRemainingDays: 'Remaining days', showTodayMarker: 'Today marker', showDate: 'Current date',
  pureDisplay: 'Pure display', showMonthLabels: 'Month labels', showCompletedMonths: 'Completed months',
  highlightCurrentMonth: 'Current month highlight', showMonthStrip: 'Month strip',
  showMonthProgress: 'Progress inside current month', showWeekdayLabels: 'Weekday labels',
  showWeekNumber: 'Week number', highlightCurrentWeek: 'Highlight current week',
  showProgressBar: 'Progress bar', allowPartialSegments: 'Partial segments',
  showInactiveParticles: 'Inactive particles', showCurrentParticle: 'Neck marker',
};

function field(key, title, type, values = []) {
  const label = document.createElement('label');
  const caption = document.createElement('span');
  caption.textContent = title;
  caption.id = 'label-' + key;
  const input = document.createElement(type === 'select' ? 'select' : 'input');
  input.setAttribute('aria-labelledby', caption.id);
  if (type === 'select') values.forEach(value => input.add(new Option(pretty(value), value)));
  else input.type = type;
  if (ranges[key]) [input.min, input.max, input.step] = ranges[key];
  if (type === 'checkbox') label.className = 'toggle';
  label.append(type === 'checkbox' ? input : caption, type === 'checkbox' ? caption : input);
  form.append(label);
  fields[key] = { input, caption, title, label };
}

field('layout', 'Layout', 'select', Object.keys(layouts));
field('previewDate', 'Preview date', 'date');
field('edition', 'LED edition', 'select', Object.keys(editions));
field('preset', 'Illumination', 'select', Object.keys(presets));
field('timezone', 'Timezone', 'text');
for (const key of Object.keys(ranges)) field(key, pretty(key), 'range');
for (const [key, title, choices] of [
  ['direction', 'Day illumination', ['elapsed', 'remaining']],
  ['todayMarker', 'Marker style', ['accent', 'outline', 'halo', 'inset']],
  ['weekStart', 'Week starts', ['monday', 'sunday']],
  ['centerMetric', 'Orbit center', ['percentage', 'day-number', 'remaining']],
  ['remainingMode', 'Countdown convention', ['exclude-today', 'include-today']],
  ['percentagePrecision', 'Supporting decimal places', [0, 1, 2]],
  ['heroPrecision', 'Main decimal places', [0, 1, 2]],
]) field(key, title, 'select', choices);
for (const [key, title] of Object.entries(toggles)) field(key, title, 'checkbox');

const entry = key => fields[key].input;
function set(key, value) {
  const input = entry(key);
  if (input.type === 'checkbox') input.checked = value;
  else input.value = value;
}
function applyDefaults(layout, reset) {
  const cfg = configure(layout);
  for (const [key, val] of Object.entries(cfg)) {
    if (!(key in fields) || (!reset && key === 'timezone')) continue;
    set(key, ranges[key] ? Math.round(val * 100) : val);
  }
  if (reset) set('previewDate', '2026-11-29');
}

function paint(canvas, options, model) {
  const [w, h] = reference[options.family];
  const density = 3;
  canvas.width = w * density;
  canvas.height = h * density;
  canvas.style.aspectRatio = w + ' / ' + h;
  canvas.setAttribute('aria-label', pretty(options.layout) + ' year preview');
  const context = canvas.getContext('2d');
  context.scale(density, density);
  context.fillStyle = original.background;
  context.fillRect(0, 0, w, h);
  for (const item of renderYear(options, model, w, h, density)) {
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
  const cfg = {};
  for (const [key, { input }] of Object.entries(fields)) {
    if (key === 'previewDate') continue;
    cfg[key] = input.type === 'checkbox' ? input.checked : ranges[key] ? Number(input.value) / 100 :
      key.endsWith('Precision') ? Number(input.value) : input.value;
  }
  const options = configure(cfg);
  const layout = cfg.layout;
  const is = (...names) => names.includes(layout);
  const days = is('epoch', 'epoch-mini', 'odyssey', 'orbit-year', 'almanac', 'chronicle');
  const glass = is('hourglass', 'sand');
  const show = {
    direction: days, todayMarker: days || glass, showTodayMarker: days || glass,
    reduceDenseGridGlow: days, weekStart: is('chronicle'), centerMetric: is('odyssey', 'orbit-year'),
    remainingMode: is('epoch', 'epoch-mini', 'odyssey', 'meridian', 'hourglass', 'countdown', 'sand') ||
      (is('orbit-year') && options.centerMetric === 'remaining'),
    percentagePrecision: is('epoch', 'epoch-mini', 'chronicle'),
    heroPrecision: is('odyssey', 'orbit-year', 'meridian', 'percent'),
    showDayNumber: is('epoch', 'almanac', 'orbit-year'),
    showPercentage: is('epoch', 'epoch-mini', 'odyssey', 'meridian', 'chronicle', 'percent'),
    showCompletedDays: is('meridian', 'chronicle'),
    showRemainingDays: is('epoch', 'epoch-mini', 'odyssey', 'meridian', 'hourglass', 'countdown', 'sand'),
    showDate: is('almanac'), pureDisplay: is('epoch', 'epoch-mini', 'almanac', 'chronicle', 'chapters', 'sand'),
    showMonthLabels: is('almanac', 'meridian', 'chronicle', 'chapters'),
    showCompletedMonths: is('almanac', 'chapters'), highlightCurrentMonth: is('almanac', 'meridian', 'chronicle', 'chapters'),
    showMonthStrip: is('meridian'), showMonthProgress: is('chapters'),
    showWeekdayLabels: is('chronicle'), showWeekNumber: is('chronicle'), highlightCurrentWeek: is('chronicle'),
    showProgressBar: is('percent'), allowPartialSegments: is('percent'),
    showInactiveParticles: glass, showCurrentParticle: glass,
  };
  for (const [key, visible] of Object.entries(show)) fields[key].label.hidden = !visible;
  for (const key of Object.keys(ranges)) fields[key].caption.textContent = fields[key].title + ' · ' + entry(key).value + '%';
  let model;
  try {
    const [year, month, day] = entry('previewDate').value.split('-').map(Number);
    model = calendar(year, month, day, options.weekStart);
  } catch {
    model = calendar(2026, 11, 29, options.weekStart);
  }
  preview.style.setProperty('--display-width', options.family === 'medium' ? '470px' : '253px');
  paint(preview, options, model);
  output.value = JSON.stringify(cfg);
  status.textContent = '';
}

function reset() { applyDefaults('epoch', true); update(); }
form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('input', event => {
  if (event.target === entry('layout')) applyDefaults(entry('layout').value, false);
  if (event.target === entry('preset')) {
    const preset = presets[entry('preset').value];
    set('glow', preset.glow * 100);
    set('brightness', preset.brightness * 100);
  }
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
  canvas.style.setProperty('--card-width', options.family === 'medium' ? '100%' : '158px');
  paint(canvas, options, calendar(2026, 11, 29));
  figure.append(canvas, caption);
  document.getElementById('gallery').append(figure);
}
reset();
