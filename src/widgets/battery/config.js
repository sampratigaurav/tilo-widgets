const { resolveTheme } = require('../../themes/resolver');
const { owns: hasTheme } = require('../../themes/contract');
const { original, editions, presets } = require('../../themes/original');
const { reference } = require('../../rendering/frames');

const layouts = {
  power: { id: 'TB-M01', family: 'medium', status: true, target: true },
  reactor: { id: 'TB-M02', family: 'medium', status: true },
  cell: { id: 'TB-M03', family: 'medium', pure: true },
  voltage: { id: 'TB-M04', family: 'medium', status: true, target: true, mode: 'instrument' },
  dynamo: { id: 'TB-M05', family: 'medium', status: true, target: true },
  reserve: { id: 'TB-M06', family: 'medium', status: true },
  'power-mini': { id: 'TB-S01', family: 'small', status: true },
  core: { id: 'TB-S02', family: 'small', pure: true },
  'cell-mini': { id: 'TB-S03', family: 'small', pure: true },
  cartridge: { id: 'TB-S04', family: 'small', pure: true },
  bolt: { id: 'TB-S05', family: 'small', status: true, pure: true },
  stack: { id: 'TB-S06', family: 'small', pure: true },
};
const defaults = { medium: 'power', small: 'power-mini' };
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const record = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const patterns = ['horizontal', 'vertical', 'reverse', 'serpentine'];

function configure(input, widgetFamily, catalog) {
  let raw = input;
  if (typeof input === 'string') {
    const text = input.trim();
    if (own(layouts, text)) raw = { layout: text };
    else {
      try { raw = JSON.parse(text); } catch { raw = {}; }
    }
  }
  raw = record(raw);
  const theme = resolveTheme(hasTheme(raw, 'theme') ? raw.theme : undefined, catalog);
  const { editions, presets, tokens } = theme;
  const sections = { appearance: { primaryColor: 'color', glowIntensity: 'glow', colorMode: 'colorMode',
    edition: 'edition', preset: 'preset', brightness: 'brightness', showInactivePixels: 'showInactivePixels',
    reduceDenseGridGlow: 'reduceDenseGridGlow' },
  matrix: { cornerRadiusRatio: 'roundness' },
  content: { showHeader: 'showHeader', showFooter: 'showFooter', showPercentage: 'showPercentage',
    showChargingStatus: 'showStatus', showDepletedPercentage: 'showDepletedPercentage',
    showLastUpdated: 'showLastUpdated', pureDisplay: 'pureDisplay' },
  cellMatrix: { fillDirection: 'fillDirection' }, batteryShape: { partialSegments: 'partialSegments' },
  rings: { centerMetric: 'centerMetric' }, instrument: { showNeedle: 'showNeedle', showScale: 'showScale' },
  icons: { adaptiveStateIcons: 'adaptiveStateIcons', icon: 'icon' } };
  const v = Object.create(null);
  for (const [section, keys] of Object.entries(sections)) {
    const values = record(raw[section]);
    for (const [key, dest] of Object.entries(keys)) if (own(values, key)) v[dest] = values[key];
  }
  Object.assign(v, raw);
  const family = own(defaults, widgetFamily) ? widgetFamily : own(layouts, v.layout) ? layouts[v.layout].family : 'medium';
  const layout = own(layouts, v.layout) && layouts[v.layout].family === family ? v.layout : defaults[family];
  const selected = layouts[layout];
  const edition = own(editions, v.edition) ? v.edition : 'white';
  const preset = own(presets, v.preset) ? v.preset : 'soft-glow';
  const isHex = typeof v.color === 'string' && /^#[0-9a-f]{6}$/i.test(v.color);
  const pick = (value, values, fallback) => values.includes(value) ? value : fallback;
  const flag = (key, fallback = true) => typeof v[key] === 'boolean' ? v[key] : fallback;
  const range = (value, fallback, min, max) => Math.min(max, Math.max(min, Number.isFinite(value) ? value : fallback));
  const threshold = record(v.thresholds);
  const low = Math.round(range(threshold.low, 20, 2, 50));
  const critical = Math.round(range(threshold.critical, 10, 1, low - 1));
  const target = record(v.chargeTarget);
  return {themeId:theme.id,theme,
    family, layout, edition, preset,
    colorMode: pick(v.colorMode, ['monochrome', 'custom', 'adaptive', 'instrument'],
      (isHex || edition !== 'white') ? 'custom' : selected.mode || 'adaptive'),
    color: isHex ? v.color.toUpperCase() : editions[edition],
    glow: range(v.glow, presets[preset].glow, 0, 1),
    brightness: range(v.brightness, presets[preset].brightness, 0.2, 1),
    roundness: range(v.roundness, tokens.roundness, 0, 0.5),
    thresholds: { low, critical },
    chargeTarget: { enabled: !!selected.target && target.enabled === true, percentage: Math.round(range(target.percentage, 80, 50, 100) / 5) * 5 },
    fillDirection: pick(v.fillDirection, patterns, 'horizontal'),
    centerMetric: pick(v.centerMetric, ['percentage', 'lightning', 'none'], 'percentage'),
    icon: pick(v.icon, ['battery', 'lightning', 'full', 'low-battery', 'plug', 'power', 'unavailable', 'warning'], 'battery'),
    showHeader: flag('showHeader'), showFooter: flag('showFooter'), showPercentage: flag('showPercentage'),
    showStatus: flag('showStatus', !!selected.status), showDepletedPercentage: flag('showDepletedPercentage', layout === 'power'),
    showPointsToFull: flag('showPointsToFull'), showLastUpdated: flag('showLastUpdated', false),
    showInactivePixels: flag('showInactivePixels'), reduceDenseGridGlow: flag('reduceDenseGridGlow'),
    showNeedle: flag('showNeedle'), showScale: flag('showScale'), showCondition: flag('showCondition'),
    showActiveCount: flag('showActiveCount'), showInactiveCount: flag('showInactiveCount'),
    adaptiveStateIcons: flag('adaptiveStateIcons'), partialSegments: flag('partialSegments'),
    pureDisplay: !!selected.pure && flag('pureDisplay', false),
  };
}
module.exports = { layouts, patterns, configure, original, editions, presets, reference };
