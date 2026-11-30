const { editions, original } = require('./config');

function colorsFor(original, editions) {
  return {
    normal: original.white, full: editions['ice-blue'], charging: editions.phosphor,
    low: editions.amber, critical: editions.crimson, unknown: original.secondary, unavailable: original.secondary,
  };
}
const stateColors = colorsFor(original, editions);
function batteryColors(options) {
  return options.theme ? colorsFor(options.theme.tokens, options.theme.editions) : stateColors;
}
const stateLabels = {
  normal: 'DISCHARGING', full: 'FULLY CHARGED', charging: 'CHARGING', low: 'LOW BATTERY',
  critical: 'CRITICAL LEVEL', unknown: 'POWER STATE UNKNOWN', unavailable: 'DATA UNAVAILABLE',
};
const stateIcons = {
  normal: 'battery', full: 'full', charging: 'lightning', low: 'low-battery',
  critical: 'warning', unknown: 'power', unavailable: 'unavailable',
};

function batteryReading(level, state, deviceLabel, now) {
  const available = Number.isFinite(level) && level >= 0 && level <= 1;
  const percentage = available ? Math.round(level * 100) : null;
  return { available, level: available ? level : null, percentage,
    displayFraction: available ? percentage / 100 : null, state, deviceLabel,
    lowPowerMode: null, sampledAt: now.toISOString() };
}

function getBatteryData(device, now = new Date()) {
  const read = (method, fallback) => {
    try { return device[method](); } catch { return fallback; }
  };
  const level = read('batteryLevel', null);
  const state = read('isFullyCharged', false) === true ? 'full' :
    read('isCharging', false) === true ? 'charging' :
      read('isDischarging', false) === true ? 'discharging' : 'unknown';
  const deviceLabel = read('isPad', false) ? 'IPAD' : read('isPhone', true) ? 'IPHONE' : 'DEVICE';
  return batteryReading(level, state, deviceLabel, now);
}

function batteryModel(data, options) {
  const stateColors = batteryColors(options);
  const tokens = options.theme?.tokens ?? original;
  const value = data.percentage;
  const critical = data.available && value <= options.thresholds.critical;
  const low = data.available && value <= options.thresholds.low;
  const zone = critical ? 'critical' : low ? 'low' : 'normal';
  const state = !data.available ? 'unavailable' : data.state === 'full' ? 'full' :
    data.state === 'charging' ? 'charging' : critical ? 'critical' : low ? 'low' :
      data.state === 'discharging' ? 'normal' : 'unknown';
  const refreshMinutes = state === 'charging' ? 5 : state === 'critical' || state === 'low' ? 10 : 15;
  const depleted = data.available ? 100 - value : null;
  const target = options.chargeTarget.enabled && data.available ? options.chargeTarget.percentage : null;
  return {
    ...data, value, critical, low, zone, semanticState: state, status: stateLabels[state],
    icon: stateIcons[state], refreshMinutes, depleted, target,
    targetDifference: target === null ? null : Math.max(0, target - value),
    color: options.colorMode === 'custom' ? options.color : options.colorMode === 'monochrome' ? tokens.white :
      options.colorMode === 'instrument' && data.available ? stateColors[zone] : stateColors[state],
  };
}

function segmentFraction(percentage, count, index, partial = true) {
  if (percentage === null) return 0;
  const exact = percentage * count / 100;
  return Math.min(1, Math.max(0, (partial ? exact : Math.floor(exact)) - index));
}
function ringActiveCount(percentage, count) {
  return percentage === null ? 0 : percentage === 100 ? count : Math.min(count - 1, Math.round(percentage * count / 100));
}
function matrixCells(cols, pattern) {
  const rows = 100 / cols;
  return Array.from({ length: 100 }, (_, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    if (pattern === 'vertical') return { x: Math.floor(i / rows), y: i % rows };
    if (pattern === 'reverse') return { x: cols - col - 1, y: rows - row - 1 };
    return { x: pattern === 'serpentine' && row % 2 ? cols - col - 1 : col, y: row };
  });
}
function needlePoint(cx, cy, radius, percentage) {
  const angle = Math.PI * (1 - percentage / 100);
  return { x: cx + radius * Math.cos(angle), y: cy - radius * Math.sin(angle) };
}
module.exports = { batteryReading, getBatteryData, batteryModel, segmentFraction, ringActiveCount, matrixCells,
  needlePoint, stateColors, batteryColors };
