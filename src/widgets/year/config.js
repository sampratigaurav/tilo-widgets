const { resolveTheme } = require('../../themes/resolver');
const { owns: hasTheme } = require('../../themes/contract');
const { original, editions, presets } = require('../../themes/original');
const { reference } = require('../../rendering/frames');
const layouts = {
  epoch: { id: 'TY-M01', family: 'medium' },
  odyssey: { id: 'TY-M02', family: 'medium', centerMetric: 'day-number' },
  almanac: { id: 'TY-M03', family: 'medium', showDate: true },
  meridian: { id: 'TY-M04', family: 'medium' },
  chronicle: { id: 'TY-M05', family: 'medium' },
  hourglass: { id: 'TY-M06', family: 'medium' },
  'epoch-mini': { id: 'TY-S01', family: 'small' },
  'orbit-year': { id: 'TY-S02', family: 'small' },
  percent: { id: 'TY-S03', family: 'small' },
  countdown: { id: 'TY-S04', family: 'small' },
  chapters: { id: 'TY-S05', family: 'small' },
  sand: { id: 'TY-S06', family: 'small' },
};
const defaults = { medium: 'epoch', small: 'epoch-mini' };
const owns = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const record = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};

function configure(input, widgetFamily, catalog) {
  let raw = input;
  if (typeof input === 'string') {
    const text = input.trim();
    if (owns(layouts, text)) raw = { layout: text };
    else {
      try { raw = JSON.parse(text); } catch { raw = {}; }
    }
  }
  const inputOptions = record(raw);
  const theme = resolveTheme(hasTheme(inputOptions, 'theme') ? inputOptions.theme : undefined, catalog);
  const { editions, presets, tokens } = theme;
  const sections = {
    calendar: { timezone: 'timezone', weekStart: 'weekStart' },
    progress: { percentagePrecision: 'percentagePrecision', heroPrecision: 'heroPrecision', remainingMode: 'remainingMode' },
    appearance: { preset: 'preset', primaryColor: 'color', todayColor: 'todayColor', glowIntensity: 'glow',
      brightness: 'brightness', showInactivePixels: 'showInactivePixels', reduceDenseGridGlow: 'reduceDenseGridGlow' },
    matrix: { cornerRadiusRatio: 'roundness' },
    dayMatrix: { direction: 'direction', todayMarker: 'todayMarker' },
    content: { showHeader: 'showHeader', showYear: 'showYear', showDayNumber: 'showDayNumber',
      showPercentage: 'showPercentage', showCompletedDays: 'showCompletedDays', showRemainingDays: 'showRemainingDays',
      showTodayMarker: 'showTodayMarker', showFooter: 'showFooter', showDate: 'showDate', pureDisplay: 'pureDisplay' },
    orbit: { centerMetric: 'centerMetric' },
    months: { showLabels: 'showMonthLabels', showMonthProgress: 'showMonthProgress',
      showCompletedMonths: 'showCompletedMonths', highlightCurrentMonth: 'highlightCurrentMonth' },
    chronicle: { showMonthLabels: 'showMonthLabels', showWeekdayLabels: 'showWeekdayLabels',
      showWeekNumber: 'showWeekNumber', highlightCurrentWeek: 'highlightCurrentWeek' },
    percent: { showProgressBar: 'showProgressBar', allowPartialSegments: 'allowPartialSegments' },
    countdown: { remainingMode: 'remainingMode', showYear: 'showYear' },
    hourglass: { showInactiveParticles: 'showInactiveParticles', showCurrentParticle: 'showCurrentParticle',
      showRemainingDays: 'showRemainingDays' },
  };
  const value = {};
  for (const [section, map] of Object.entries(sections)) {
    if (['chronicle', 'percent', 'countdown', 'hourglass'].includes(section) && inputOptions.layout !== section &&
        !(section === 'hourglass' && inputOptions.layout === 'sand')) continue;
    const values = record(inputOptions[section]);
    for (const [key, dest] of Object.entries(map)) if (owns(values, key)) value[dest] = values[key];
  }
  Object.assign(value, inputOptions);
  const family = owns(defaults, widgetFamily) ? widgetFamily : layouts[value.layout]?.family || 'medium';
  const layout = owns(layouts, value.layout) && layouts[value.layout].family === family ? value.layout : defaults[family];
  const selected = layouts[layout];
  const preset = owns(presets, value.preset) ? value.preset : 'soft-glow';
  const edition = owns(editions, value.edition) ? value.edition : 'white';
  const pick = (v, list, fallback) => list.includes(v) ? v : fallback;
  const clamp = (v, fallback, min, max) => Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
  const flag = (key, fallback = true) => typeof value[key] === 'boolean' ? value[key] : fallback;
  const hex = color => typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color);

  return {themeId:theme.id,theme,
    layout, family, preset, edition,
    color: hex(value.color) ? value.color.toUpperCase() : editions[edition],
    todayColor: hex(value.todayColor) ? value.todayColor.toUpperCase() : null,
    timezone: typeof value.timezone === 'string' && value.timezone.trim() ? value.timezone.trim() : 'device',
    weekStart: pick(value.weekStart, ['monday', 'sunday'], 'monday'),
    direction: pick(value.direction, ['elapsed', 'remaining'], 'elapsed'),
    todayMarker: pick(value.todayMarker, ['accent', 'outline', 'halo', 'inset'], 'accent'),
    centerMetric: pick(value.centerMetric, ['percentage', 'day-number', 'remaining'], selected.centerMetric || 'percentage'),
    remainingMode: pick(value.remainingMode, ['exclude-today', 'include-today'], 'exclude-today'),
    percentagePrecision: pick(value.percentagePrecision, [0, 1, 2], 2),
    heroPrecision: pick(value.heroPrecision, [0, 1, 2], 0),
    glow: clamp(value.glow, presets[preset].glow, 0, 1),
    brightness: clamp(value.brightness, presets[preset].brightness, 0.2, 1),
    roundness: clamp(value.roundness, tokens.roundness, 0, 0.5),
    showInactivePixels: flag('showInactivePixels'), reduceDenseGridGlow: flag('reduceDenseGridGlow'),
    showHeader: flag('showHeader'), showFooter: flag('showFooter'), showYear: flag('showYear'),
    showDayNumber: flag('showDayNumber'), showPercentage: flag('showPercentage'),
    showCompletedDays: flag('showCompletedDays'), showRemainingDays: flag('showRemainingDays'),
    showTodayMarker: flag('showTodayMarker'), showDate: flag('showDate', !!selected.showDate),
    pureDisplay: flag('pureDisplay', false), showMonthLabels: flag('showMonthLabels'),
    showCompletedMonths: flag('showCompletedMonths'), highlightCurrentMonth: flag('highlightCurrentMonth'),
    showMonthStrip: flag('showMonthStrip'), showMonthProgress: flag('showMonthProgress'),
    showWeekdayLabels: flag('showWeekdayLabels'), showWeekNumber: flag('showWeekNumber'),
    highlightCurrentWeek: flag('highlightCurrentWeek', false), showProgressBar: flag('showProgressBar'),
    allowPartialSegments: flag('allowPartialSegments'), showInactiveParticles: flag('showInactiveParticles'),
    showCurrentParticle: flag('showCurrentParticle'),
  };
}

module.exports = { configure, layouts, original, editions, presets, reference };
