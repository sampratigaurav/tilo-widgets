const { owns, idSyntax } = require('./contract');
const { registry } = require('./registry');

function resolveTheme(value, catalog = registry) {
  const id = typeof value === 'string' ? value.trim() : '';
  return (idSyntax(id) ? catalog.get(id) : undefined) ?? catalog.get('original');
}
function themeInput(parameter, savedAppearance) {
  if (owns(parameter,'theme')) return {present:true,value:parameter.theme};
  if (owns(parameter,'appearance') && owns(parameter.appearance,'theme')) return {present:true,value:parameter.appearance.theme};
  if (owns(savedAppearance,'theme')) return {present:true,value:savedAppearance.theme};
  return {present:false};
}
function storedAppearance(appearance, selection, catalog) {
  const {theme:ignored,...result} = appearance ?? {};
  const theme = resolveTheme(selection.value,catalog);
  if (selection.present && theme.id !== 'original') result.theme = theme.id;
  return result;
}
module.exports = {resolveTheme, themeInput, storedAppearance};
