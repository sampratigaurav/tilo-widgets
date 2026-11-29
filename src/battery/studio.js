const { configure, layouts, patterns, editions, presets, reference, original } = require('./config');
const { batteryReading, batteryModel } = require('./model');
const { renderBattery } = require('./face');

const form = document.getElementById('controls');
const preview = document.getElementById('preview');
const output = document.getElementById('output');
const status = document.getElementById('status');
const pretty = key => String(key).split('-').map(word => word[0].toUpperCase() + word.slice(1)).join(' ');
const fields = {};
const ranges = {
  level: [0, 100, 1], glow: [0, 100, 5], brightness: [20, 100, 5], roundness: [0, 50, 5],
  critical: [1, 19, 1], low: [2, 50, 1], target: [50, 100, 5],
};
const toggles = {
  showHeader: 'Header', showFooter: 'Footer', showPercentage: 'Percentage', showStatus: 'Status label',
  showDepletedPercentage: 'Depleted percentage', showPointsToFull: 'Points to full', showLastUpdated: 'Last updated',
  pureDisplay: 'Pure Energy', showInactivePixels: 'Inactive pixels', reduceDenseGridGlow: 'Reduce dense-grid glow',
  partialSegments: 'Partial segments', showNeedle: 'Needle', showScale: 'Instrument scale',
  showCondition: 'Condition label', showActiveCount: 'Active cell count', showInactiveCount: 'Inactive cell count',
  adaptiveStateIcons: 'Adaptive icon', targetEnabled: 'Charge target',
};
function field(key, title, type, values = []) {
  const label = document.createElement('label');
  const caption = document.createElement('span');
  caption.textContent = title;
  caption.id = 'label-' + key;
  const input = document.createElement(type === 'select' ? 'select' : 'input');
  input.setAttribute('aria-labelledby', caption.id);
  if (type === 'select') values.forEach(value => input.add(new Option(value === 'discharging' ? 'Unplugged' : pretty(value), value)));
  else input.type = type;
  if (ranges[key]) [input.min, input.max, input.step] = ranges[key];
  if (type === 'checkbox') label.className = 'toggle';
  label.append(type === 'checkbox' ? input : caption, type === 'checkbox' ? caption : input);
  form.append(label);
  fields[key] = { input, caption, title, label };
}
for (const [key, title, values] of [
  ['layout', 'Layout', Object.keys(layouts)],
  ['state', 'Preview power state', ['discharging', 'charging', 'full', 'unknown', 'unavailable']],
  ['colorMode', 'Color mode', ['adaptive', 'monochrome', 'custom', 'instrument']],
  ['edition', 'LED edition', Object.keys(editions)], ['preset', 'Illumination', Object.keys(presets)],
  ['fillDirection', 'Cell fill pattern', patterns], ['centerMetric', 'Core center', ['percentage', 'lightning', 'none']],
  ['icon', 'Fixed artwork', ['battery', 'lightning', 'full', 'low-battery', 'plug', 'power', 'unavailable', 'warning']],
]) field(key, title, 'select', values);
field('color', 'Custom HEX', 'color');
const titles = { level: 'Preview charge', critical: 'Critical threshold', low: 'Low threshold', target: 'Target percentage' };
for (const key of Object.keys(ranges)) field(key, titles[key] || pretty(key), 'range');
for (const [key, title] of Object.entries(toggles)) field(key, title, 'checkbox');

const entry = key => fields[key].input;
const value = key => entry(key).value;
function set(key, val) {
  const input = entry(key);
  if (input.type === 'checkbox') input.checked = val;
  else input.value = val;
}
function applyDefaults(layout, reset) {
  const cfg = configure(layout);
  entry('critical').max = 19;
  entry('low').min = 2;
  for (const [key, val] of Object.entries(cfg)) if (key in fields) {
    set(key, ranges[key] ? Math.round(val * 100) : val);
  }
  set('critical', cfg.thresholds.critical);
  set('low', cfg.thresholds.low);
  set('target', cfg.chargeTarget.percentage);
  set('targetEnabled', cfg.chargeTarget.enabled);
  if (reset) { set('level', 78); set('state', 'discharging'); }
}
function paint(canvas, options, model) {
  const [w, h] = reference[options.family];
  const density = 3;
  canvas.width = w * density;
  canvas.height = h * density;
  canvas.style.aspectRatio = w + ' / ' + h;
  canvas.setAttribute('aria-label', pretty(options.layout) + ' battery preview');
  const context = canvas.getContext('2d');
  context.scale(density, density);
  context.fillStyle = original.background;
  context.fillRect(0, 0, w, h);
  for (const item of renderBattery(options, model, w, h, density)) {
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


const sampleTime = new Date(2026, 10, 29, 13, 51);
function update() {
  const cfg = {
    thresholds: { low: Number(value('low')), critical: Number(value('critical')) },
    chargeTarget: { enabled: entry('targetEnabled').checked, percentage: Number(value('target')) },
  };
  for (const [key, { input }] of Object.entries(fields)) {
    if (['state', 'level', 'low', 'critical', 'target', 'targetEnabled'].includes(key)) continue;
    cfg[key] = input.type === 'checkbox' ? input.checked : ranges[key] ? Number(input.value) / 100 : input.value;
  }
  if (cfg.colorMode !== 'custom') delete cfg.color;
  const options = configure(cfg);
  entry('critical').max = options.thresholds.low - 1;
  entry('low').min = options.thresholds.critical + 1;
  const is = (...names) => names.includes(options.layout);
  const layout = layouts[options.layout];
  const show = {
    color: options.colorMode === 'custom', edition: options.colorMode === 'custom',
    fillDirection: is('cell','cell-mini'), centerMetric: is('core'), pureDisplay: !!layout.pure,
    icon: is('dynamo','bolt') && !options.adaptiveStateIcons,
    adaptiveStateIcons: is('dynamo','bolt'),
    showStatus: !!layout.status || is('cell','core'), showDepletedPercentage: is('power'),
    showPointsToFull: is('dynamo'), showNeedle: is('reserve'), showScale: is('reserve','voltage'),
    showCondition: is('reserve','voltage'), showActiveCount: is('cell'), showInactiveCount: is('cell'),
    partialSegments: is('power','voltage','dynamo','power-mini','cartridge','stack'),
    targetEnabled: !!layout.target, target: !!layout.target && cfg.chargeTarget.enabled,
  };
  for (const [key, visible] of Object.entries(show)) fields[key].label.hidden = !visible;
  for (const key of Object.keys(ranges)) fields[key].caption.textContent = fields[key].title + ' · ' + value(key) + '%';
  const state = value('state');
  const data = batteryReading(state === 'unavailable' ? null : Number(value('level')) / 100, state, 'IPHONE', sampleTime);
  preview.style.setProperty('--display-width', options.family === 'medium' ? '470px' : '253px');
  paint(preview, options, batteryModel(data, options));
  output.value = JSON.stringify(cfg);
  status.textContent = '';
}
function reset() { applyDefaults('power', true); update(); }
form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('input', event => {
  if (event.target === entry('layout')) applyDefaults(value('layout'), false);
  if (event.target === entry('preset')) {
    const preset = presets[value('preset')];
    set('glow', preset.glow * 100);
    set('brightness', preset.brightness * 100);
  }
  if (event.target === entry('edition')) set('color', editions[value('edition')]);
  if (event.target === entry('state') && value('state') === 'full') set('level', 100);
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
  const state = ['dynamo', 'bolt'].includes(layout) ? 'charging' : 'discharging';
  const data = batteryReading(0.78, state, 'IPHONE', sampleTime);
  canvas.style.setProperty('--card-width', options.family === 'medium' ? '100%' : '158px');
  paint(canvas, options, batteryModel(data, options));
  figure.append(canvas, caption);
  document.getElementById('gallery').append(figure);
}
reset();
