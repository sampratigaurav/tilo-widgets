const { validateTheme } = require('./contract');
const { definition } = require('./original');

function createRegistry(definitions) {
  if (!Array.isArray(definitions)) throw new TypeError('Expected static theme definitions');
  const themes = new Map();
  for (const value of definitions) {
    const theme = validateTheme(value);
    if (themes.has(theme.id)) throw new TypeError('Duplicate theme ' + theme.id);
    themes.set(theme.id, theme);
  }
  const original = themes.get('original');
  if (!original) throw new TypeError('Missing Original theme');
  const ordered = Object.freeze([original, ...[...themes.values()].filter(theme => theme !== original)]);
  return Object.freeze({get:id => themes.get(id), list:() => ordered});
}

const registry = createRegistry([definition]);
module.exports = {createRegistry, registry};
