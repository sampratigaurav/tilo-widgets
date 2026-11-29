const original = Object.freeze({
  background: '#000000', white: '#FFFFFF', inactive: '#1B1B1B',
  secondary: '#888888', divider: '#292929', dim: '#C4C4C4',
  gap: 0.24, roundness: 0.15, segments: 60,
});

const editions = {
  white: original.white, lavender: '#C7B5FF', 'ice-blue': '#BEDCFF',
  phosphor: '#74FF98', amber: '#FFB45E', crimson: '#FF7373',
};
const presets = {
  classic: { glow: 0, brightness: 1 },
  'soft-glow': { glow: 0.45, brightness: 1 },
  neon: { glow: 0.85, brightness: 1 },
  night: { glow: 0.15, brightness: 0.45 },
};
const layouts = {
  signature: { id: 'TC-M01', family: 'medium' },
  orbit: { id: 'TC-M02', family: 'medium', showDate: true, minuteVisualization: 'ring' },
  timeline: { id: 'TC-M03', family: 'medium', showDate: true, minuteVisualization: 'strip' },
  dual: { id: 'TC-M04', family: 'medium', format: '24h', showDate: true, showTimezone: true },
  stack: { id: 'TC-S01', family: 'small' },
  compact: { id: 'TC-S02', family: 'small', showDate: true },
  'orbit-mini': { id: 'TC-S03', family: 'small', minuteVisualization: 'ring' },
  modular: { id: 'TC-S04', family: 'small', glow: 0.15 },
};
const defaultLayout = { small: 'stack', medium: 'signature' };
const reference = { small: [158, 158], medium: [338, 158] };
const owns = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

function readParameter(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  if (typeof value !== 'string') return {};
  const text = value.trim();
  if (owns(layouts, text)) return { layout: text };
  try {
    const result = JSON.parse(text);
    return result && typeof result === 'object' && !Array.isArray(result) ? result : {};
  } catch {
    return {};
  }
}

function configure(input, widgetFamily) {
  const value = readParameter(input);
  const family = owns(defaultLayout, widgetFamily) ? widgetFamily :
    (owns(layouts, value.layout) ? layouts[value.layout].family : 'medium');
  const layout = owns(layouts, value.layout) && layouts[value.layout].family === family
    ? value.layout : defaultLayout[family];
  const defaults = layouts[layout];
  const preset = owns(presets, value.preset) ? value.preset : 'soft-glow';
  const illumination = presets[preset];
  const number = (key, fallback, min, max) => Number.isFinite(value[key])
    ? Math.max(min, Math.min(max, value[key])) : fallback;
  const flag = (key, fallback) => typeof value[key] === 'boolean' ? value[key] : fallback;
  const zone = (key, fallback) => typeof value[key] === 'string' && value[key].trim()
    ? value[key].trim() : fallback;
  return {
    layout, family, preset,
    edition: owns(editions, value.edition) ? value.edition : 'white',
    color: typeof value.color === 'string' && /^#[\da-f]{6}$/i.test(value.color)
      ? value.color : editions[owns(editions, value.edition) ? value.edition : 'white'],
    format: ['12h', '24h'].includes(value.format) ? value.format : defaults.format || '12h',
    timezone: zone('timezone', 'device'),
    secondaryTimezone: zone('secondaryTimezone', 'UTC'),
    primaryCity: typeof value.primaryCity === 'string' ? value.primaryCity.trim().slice(0, 32) : '',
    secondaryCity: typeof value.secondaryCity === 'string' ? value.secondaryCity.trim().slice(0, 32) : '',
    leadingZero: flag('leadingZero', true),
    showAMPM: flag('showAMPM', true),
    showDate: flag('showDate', defaults.showDate || false),
    showTimezone: flag('showTimezone', defaults.showTimezone || false),
    showInactivePixels: flag('showInactivePixels', true),
    showRing: flag('showRing', true),
    showCenterValue: flag('showCenterValue', true),
    showModuleLabels: flag('showModuleLabels', true),
    showOffsets: flag('showOffsets', true),
    showCityNames: flag('showCityNames', true),
    showTimeDifference: flag('showTimeDifference', true),
    orbitMode: ['progress', 'position', 'trail'].includes(value.orbitMode) ? value.orbitMode : 'progress',
    glow: number('glow', !owns(presets, value.preset) && defaults.glow !== undefined
      ? defaults.glow : illumination.glow, 0, 1),
    brightness: number('brightness', illumination.brightness, 0.2, 1),
    roundness: number('roundness', original.roundness, 0, 0.5),
    secondaryBrightness: number('secondaryBrightness', 0.77, 0.4, 1),
  };
}

module.exports = { original, layouts, editions, presets, defaultLayout, reference, configure };
