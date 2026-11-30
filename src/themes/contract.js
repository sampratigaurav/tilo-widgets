const layoutSlugs = require('./layouts');

const owns = (object, key) => object != null && Object.prototype.hasOwnProperty.call(object, key);
const hex = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
const idSyntax = value => typeof value === 'string' && value.length <= 32 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const ranges = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
const fields = ['schemaVersion', 'id', 'label', 'tokens', 'editions', 'presets', 'typography'];
const tokenColors = ['background', 'white', 'inactive', 'secondary', 'divider', 'dim'];
const optionalTokenColors = ['surface', 'border'];
const ledShapes = ['rounded', 'square', 'circle', 'diamond', 'ring'];
const glyphKeys = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'P', 'A', 'M'];
const editionIds = ['white', 'lavender', 'ice-blue', 'phosphor', 'amber', 'crimson'];
const presetIds = ['classic', 'soft-glow', 'neon', 'night'];

function object(value, label, required, optional = []) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      ![null, Object.prototype].includes(Object.getPrototypeOf(value))) {
    throw new TypeError('Invalid theme ' + label);
  }
  for (const key of Reflect.ownKeys(value)) {
    if (![...required, ...optional].includes(key) || !owns(Object.getOwnPropertyDescriptor(value, key), 'value')) {
      throw new TypeError('Unknown or non-data theme field in ' + label + ': ' + String(key));
    }
  }
  for (const key of required) {
    if (!owns(value, key)) throw new TypeError('Missing theme ' + label + '.' + key);
  }
}
function checkedMap(value, label, keys, check, copyValue = entry => entry) {
  object(value, label, keys);
  const copy = Object.create(null);
  for (const key of keys) {
    if (!check(value[key])) throw new TypeError('Invalid theme ' + label + '.' + key);
    copy[key] = copyValue(value[key]);
  }
  return Object.freeze(copy);
}

const frozenOverride = implementation => Object.freeze(context => implementation(context));

function validateTheme(definition) {
  object(definition, 'definition', fields, ['components','layouts']);
  const {schemaVersion, id, label, tokens, editions, presets, typography} = definition;
  if (schemaVersion !== 1 || !idSyntax(id) || typeof label !== 'string' || !label.trim()) {
    throw new TypeError('Invalid theme version, ID or label');
  }
  object(tokens, 'tokens', [...tokenColors, 'gap', 'roundness', 'segments'], [...optionalTokenColors, 'borderWidth', 'ledShape']);
  const colors = checkedMap(Object.fromEntries(tokenColors.map(key => [key, tokens[key]])), 'tokens', tokenColors, hex);
  const extraTokens = Object.create(null);
  for (const key of optionalTokenColors) {
    if (owns(tokens, key)) {
      if (!hex(tokens[key])) throw new TypeError('Invalid theme tokens.' + key);
      extraTokens[key] = tokens[key];
    }
  }
  if (owns(tokens, 'borderWidth')) {
    if (!ranges(tokens.borderWidth, 0, 4)) throw new TypeError('Invalid theme geometry');
    extraTokens.borderWidth = tokens.borderWidth;
  }
  if (owns(tokens, 'ledShape')) {
    if (!ledShapes.includes(tokens.ledShape)) throw new TypeError('Invalid theme LED shape');
    extraTokens.ledShape = tokens.ledShape;
  }
  if (!ranges(tokens.gap, 0, 1) || !ranges(tokens.roundness, 0, .5) ||
      !Number.isInteger(tokens.segments) || !ranges(tokens.segments, 12, 120)) {
    throw new TypeError('Invalid theme geometry');
  }
  object(presets, 'presets', presetIds);
  const fixedPresets = Object.fromEntries(presetIds.map(key => {
    const p = presets[key];
    object(p, 'preset ' + key, ['glow','brightness']);
    if (!ranges(p.glow, 0, 1) || !ranges(p.brightness, .2, 1)) throw new TypeError('Invalid theme preset ' + key);
    return [key, Object.freeze({glow:p.glow, brightness:p.brightness})];
  }));
  object(typography, 'typography', ['labelFont'], ['glyphs']);
  if (!['mono','system'].includes(typography.labelFont)) throw new TypeError('Invalid theme label font');
  const fixedTypography = { labelFont: typography.labelFont };
  if (owns(typography, 'glyphs')) {
    object(typography.glyphs, 'typography.glyphs', [], glyphKeys);
    const customGlyphs = Object.create(null);
    for (const key of Reflect.ownKeys(typography.glyphs)) {
      const rows = typography.glyphs[key];
      if (!Array.isArray(rows) || rows.length !== 7 || !rows.every(row => typeof row === 'string' && /^[01]{5}$/.test(row))) {
        throw new TypeError('Invalid theme typography.glyphs.' + key);
      }
      customGlyphs[key] = Object.freeze([...rows]);
    }
    fixedTypography.glyphs = Object.freeze(customGlyphs);
  }

  const components = Object.create(null), layouts = Object.create(null);
  if (owns(definition, 'components')) {
    object(definition.components, 'components', [], ['led']);
    if (owns(definition.components, 'led')) {
      if (typeof definition.components.led !== 'function') throw new TypeError('Invalid LED override');
      components.led = frozenOverride(definition.components.led);
    }
  }
  if (owns(definition, 'layouts')) {
    object(definition.layouts, 'layouts', [], Object.keys(layoutSlugs));
    for (const category of Object.keys(definition.layouts)) {
      const overrides = definition.layouts[category];
      const allowed = layoutSlugs[category].filter(slug => category !== 'github' || slug !== 'repository-hub');
      object(overrides, 'layouts.' + category, [], allowed);
      layouts[category] = checkedMap(overrides, 'layouts.' + category, Object.keys(overrides), value => typeof value === 'function', frozenOverride);
    }
  }
  return Object.freeze({
    schemaVersion, id, label:label.trim(),
    tokens:Object.freeze({...colors, ...extraTokens, gap:tokens.gap, roundness:tokens.roundness, segments:tokens.segments}),
    editions:checkedMap(editions, 'editions', editionIds, hex), presets:Object.freeze(fixedPresets),
    typography:Object.freeze(fixedTypography),
    components:Object.freeze(components), layouts:Object.freeze(layouts),
  });
}
module.exports = {validateTheme, owns, hex, idSyntax, ledShapes, glyphKeys};
