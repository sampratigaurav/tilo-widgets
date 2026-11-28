const tokens = require('../brand/tilo.json');

function preferences(parameter, defaults) {
  const [mode, accent, clock] = String(parameter || '').toLowerCase().split(',').map(value => value.trim());
  return {
    mode: ['auto', 'light', 'dark'].includes(mode) ? mode : defaults.mode,
    accent: ['mono', 'lavender', 'blue'].includes(accent) ? accent : defaults.accent,
    clock: ['12h', '24h'].includes(clock) ? clock : defaults.clock,
  };
}

function palette({ mode, accent }, usesDarkAppearance) {
  const dark = mode === 'dark' || (mode === 'auto' && usesDarkAppearance);
  const theme = tokens.theme[dark ? 'dark' : 'light'];
  const highlight = { lavender: tokens.color.lavender, blue: tokens.color['pale-blue'] }[accent];
  return {
    surface: theme.surface,
    foreground: theme.foreground,
    track: theme['muted-surface'],
    value: (dark && highlight) || theme.foreground,
    fill: highlight || theme.foreground,
  };
}

module.exports = { preferences, palette };
