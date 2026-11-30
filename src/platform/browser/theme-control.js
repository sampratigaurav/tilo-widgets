const { registry } = require('../../themes/registry');
const { resolveTheme } = require('../../themes/resolver');

function themeControl(form, configure, sliderScale = 100, catalog = registry) {
  const input = form.querySelector('#studio-theme');
  const field = key => form.querySelector('[aria-labelledby="label-' + key + '"]');
  const sliders = ['glow','brightness','roundness'];
  const originalSteps = new Map(sliders.map(key => [key,field(key).step]));
  const edited = new Set();
  let selected = false;
  for (const theme of catalog.list()) input.add(new Option(theme.label,theme.id));

  const current = () => resolveTheme(input.value,catalog);
  const parameter = raw => selected || current().id !== 'original' ? {...raw,theme:current().id} : raw;

  function rebuild(control, choices) {
    if (!control) return;
    const previous = control.value;
    const labels = new Map([...control.options].map(option => [option.value,option.text]));
    const values = [...Object.keys(choices), ...[...labels.keys()].filter(key => !Object.hasOwn(choices,key))];
    control.replaceChildren(...values.map(key => new Option(labels.get(key) ?? key,key)));
    if (values.includes(previous)) control.value = previous;
  }

  form.addEventListener('input', event => {
    if (event.target === input) {
      selected = true;
      const theme = current();
      input.value = theme.id;
      rebuild(field('edition') ?? field('palette'), theme.editions);
      rebuild(field('preset'),theme.presets);
      const raw = {layout:field('layout').value,theme:theme.id};
      if (edited.has('preset')) raw.preset = field('preset').value;
      if (field('edition')) raw.edition = field('edition').value;
      if (field('palette')) raw.palette = field('palette').value;
      const defaults = configure(raw);
      for (const key of sliders) {
        const control = field(key);
        control.step = 'any';
        if (!edited.has(key)) control.value = defaults[key] * sliderScale;
      }
      const color = field('color');
      if (color && !edited.has('color')) color.value = defaults.color;
      return;
    }
    if (event.target === field('layout')) { edited.clear(); return; }
    if (event.target === field('preset')) {
      edited.add('preset');
      edited.delete('glow');
      edited.delete('brightness');
    }
    for (const key of [...sliders,'color']) if (event.target === field(key)) edited.add(key);
  }, true);

  function reset() {
    input.value = 'original';
    selected = false;
    edited.clear();
    for (const [key,step] of originalSteps) field(key).step = step;
  }
  return {current,parameter,reset};
}
module.exports = {themeControl};
