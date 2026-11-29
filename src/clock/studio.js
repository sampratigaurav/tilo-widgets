const { configure, editions, presets, layouts, reference, original } = require('./config');
const { clockModel, zonedTime } = require('./time');
const { drawFace } = require('./face');

const form = document.getElementById('controls');
const preview = document.getElementById('preview');
const output = document.getElementById('output');
const status = document.getElementById('status');
const pretty = key => key.split('-').map(word => word[0].toUpperCase() + word.slice(1)).join(' ');
const variables = {};
const ranges = {
  glow: [0, 100, 5], brightness: [20, 100, 5], roundness: [0, 50, 5],
  secondaryBrightness: [40, 100, 1], hour: [0, 23, 1], minute: [0, 59, 1],
};

function field(key, text, type, choices = []) {
  const label = document.createElement('label');
  const caption = document.createElement('span');
  caption.textContent = text;
  caption.id = 'label-' + key;
  const input = document.createElement(type === 'select' ? 'select' : 'input');
  input.setAttribute('aria-labelledby', caption.id);
  if (type === 'select') {
    choices.forEach(value => input.add(new Option(pretty(value), value)));
  } else {
    input.type = type;
  }
  if (ranges[key]) [input.min, input.max, input.step] = ranges[key];
  if (type === 'checkbox') label.className = 'toggle';
  label.append(input.type === 'checkbox' ? input : caption, input.type === 'checkbox' ? caption : input);
  form.append(label);
  variables[key] = { input, caption, text, label };
}

field('layout', 'Layout', 'select', Object.keys(layouts));
field('edition', 'LED edition', 'select', [...Object.keys(editions), 'custom']);
field('color', 'Custom color', 'color');
field('preset', 'Illumination', 'select', Object.keys(presets));
field('format', 'Time format', 'select', ['12h', '24h']);
field('orbitMode', 'Orbit mode', 'select', ['progress', 'position', 'trail']);
field('timezone', 'Timezone', 'text');
field('secondaryTimezone', 'Second timezone', 'text');
field('primaryCity', 'First city label', 'text');
field('secondaryCity', 'Second city label', 'text');
for (const [key, label] of [
  ['hour', 'Preview hour'], ['minute', 'Preview minute'], ['glow', 'Glow'],
  ['brightness', 'Brightness'], ['roundness', 'Roundness'], ['secondaryBrightness', 'Secondary brightness'],
]) field(key, label, 'range');
for (const [key, label] of [
  ['showInactivePixels', 'Inactive pixels'], ['showAMPM', 'AM/PM'], ['showDate', 'Date'],
  ['showTimezone', 'Timezone label'], ['showRing', 'Minute ring'], ['showCenterValue', 'Minute value'],
  ['showModuleLabels', 'Module labels'], ['showCityNames', 'City names'],
  ['showOffsets', 'UTC offsets'], ['showTimeDifference', 'Time difference'], ['leadingZero', 'Leading zero'],
]) field(key, label, 'checkbox');

const value = key => variables[key].input.value;
function loadDefaults(layout, preset) {
  const defaults = configure({ layout, preset });
  if (!preset) defaults.preset = 'soft-glow';
  for (const [key, item] of Object.entries(variables)) {
    if (!(key in defaults)) continue;
    if (item.input.type === 'checkbox') item.input.checked = defaults[key];
    else if (ranges[key]) item.input.value = Math.round(defaults[key] * 100);
    else item.input.value = defaults[key];
  }
}

function paint(canvas, options, instant) {
  const [w, h] = reference[options.family];
  const density = 3;
  canvas.width = w * density;
  canvas.height = h * density;
  canvas.style.aspectRatio = w + ' / ' + h;
  canvas.setAttribute('aria-label', pretty(options.layout) + ' clock preview');
  const context = canvas.getContext('2d');
  context.scale(density, density);
  context.fillStyle = original.background;
  context.fillRect(0, 0, w, h);
  for (const item of drawFace(options, clockModel(instant, options), w, h, density)) {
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
  const parameter = {};
  for (const [key, item] of Object.entries(variables)) {
    if (key === 'hour' || key === 'minute') continue;
    if (item.input.type === 'checkbox') parameter[key] = item.input.checked;
    else if (ranges[key]) parameter[key] = Number(item.input.value) / 100;
    else parameter[key] = item.input.value;
  }
  if (parameter.edition === 'custom') delete parameter.edition;
  else delete parameter.color;
  const options = configure(parameter);
  const isOrbit = layouts[options.layout].minuteVisualization === 'ring';
  const isDual = options.layout === 'dual';
  const isModular = options.layout === 'modular';
  const irrelevant = {
    color: value('edition') !== 'custom', orbitMode: !isOrbit,
    showRing: !isOrbit, showCenterValue: !isOrbit,
    secondaryBrightness: !(isDual || isModular),
    secondaryTimezone: !isDual, primaryCity: !isDual, secondaryCity: !isDual,
    showCityNames: !isDual, showOffsets: !isDual,
    showTimeDifference: !isDual, showModuleLabels: !isModular,
    showAMPM: options.format === '24h',
  };
  for (const [key, hidden] of Object.entries(irrelevant)) variables[key].label.hidden = hidden;
  for (const [key, item] of Object.entries(variables)) {
    if (ranges[key]) item.caption.textContent = item.text + ' · ' + item.input.value +
      (key === 'hour' || key === 'minute' ? '' : '%');
  }
  const sample = new Date(Date.UTC(2026, 10, 29, Number(value('hour')), Number(value('minute'))));
  // The preview controls specify local wall time in the primary zone.
  const zoned = zonedTime(sample, options.timezone, options);
  const candidate = new Date(+sample - zoned.offset * 60000);
  const corrected = zonedTime(candidate, options.timezone, options);
  const instant = new Date(+sample - corrected.offset * 60000);
  preview.style.setProperty('--display-width', options.family === 'medium' ? '470px' : '253px');
  paint(preview, options, instant);
  output.value = JSON.stringify(parameter);
  status.textContent = '';
}

function reset() {
  loadDefaults('signature');
  variables.hour.input.value = 13;
  variables.minute.input.value = 51;
  update();
}

form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('input', event => {
  if (event.target === variables.layout.input) {
    loadDefaults(value('layout'));
  } else if (event.target === variables.preset.input) {
    const preset = presets[value('preset')];
    variables.glow.input.value = preset.glow * 100;
    variables.brightness.input.value = preset.brightness * 100;
  }
  update();
});
document.getElementById('reset').addEventListener('click', reset);
document.getElementById('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(output.value);
    status.textContent = 'Copied';
  } catch {
    output.focus();
    output.select();
    status.textContent = document.execCommand('copy') ? 'Copied' : 'Configuration selected';
  }
});

for (const layout of Object.keys(layouts)) {
  const figure = document.createElement('figure');
  const canvas = document.createElement('canvas');
  const caption = document.createElement('figcaption');
  caption.textContent = pretty(layout);
  const options = configure(layout === 'dual'
    ? { layout, timezone: 'Asia/Kolkata', secondaryTimezone: 'Europe/London', primaryCity: 'Bengaluru' }
    : { layout, timezone: 'UTC' });
  canvas.style.setProperty('--card-width', options.family === 'medium' ? '100%' : '158px');
  paint(canvas, options, new Date(layout === 'dual' ? '2026-11-29T08:21:00Z' : '2026-11-29T13:51:00Z'));
  figure.append(canvas, caption);
  document.getElementById('gallery').append(figure);
}
reset();
