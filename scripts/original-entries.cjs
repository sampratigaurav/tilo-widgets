const categories = [
  ['clock', 'Clock', 'index'],
  ['weather', 'Weather'],
  ['year', 'Year'],
  ['battery', 'Battery'],
  ['github', 'GitHub'],
  ['calendar', 'Calendar'],
  ['day', 'Day'],
  ['moon', 'Moon'],
  ['countdown', 'Countdown'],
  ['life', 'Life'],
];

module.exports = categories.map(([category, name, template = category]) => ({
  category,
  template: 'studio/' + template + '.html',
  script: 'dist/Tilo-' + name + '.js',
  studio: 'dist/' + name + '-Studio.html',
}));
