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
module.exports = { original, editions, presets };

// Keep legacy exports available as compatibility defaults for callers without resolved options.
module.exports.definition = {
  schemaVersion: 1, id: 'original', label: 'Original',
  tokens: original, editions, presets, typography: { labelFont: 'mono' },
};
