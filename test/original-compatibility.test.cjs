const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');

const originalEntries = require('../scripts/original-entries.cjs');

const instant = Date.parse('2026-11-29T18:00:00Z');
const date = new Date(instant);
const fixturePath = join(__dirname, 'fixtures/original-layouts.json');
const cases = {
  clock: [ 'drawFace', o => require('../src/widgets/clock/time').clockModel(date, o)],
  weather: [ 'renderWeather', o => {
    const { now, model } = require('../src/widgets/weather/sample').example({ temperature: 55 });
    return require('../src/widgets/weather/model').displayModel(model, o, now);
  }],
  year: [ 'renderYear', () => require('../src/core/year-calendar').calendar(2026, 11, 29)],
  battery: [ 'renderBattery', o => {
    const { batteryReading, batteryModel } = require('../src/widgets/battery/model');
    return batteryModel(batteryReading(.78, 'discharging', 'IPHONE', date), o);
  }],
  github: [ 'composition', o =>
    require('../src/widgets/github/provider').viewModel(require('../src/widgets/github/demo').demo(o), o)],
  calendar: [ 'render', (o, spec) => {
    const { clock, modelFor } = require('../src/widgets/calendar/engine');
    const c = clock(o);
    return modelFor(instant, c, o, require('../src/widgets/calendar/demo').demo(instant, c, o), spec);
  }],
  day: [ 'render', o => require('../src/widgets/day/engine').dayModel(instant, o)],
  moon: [ 'render', o => require('../src/widgets/moon/provider').readMoon(instant, o)],
  countdown: [ 'render', () => null],
  life: [ 'render', () => {
    const { profile, now } = require('../src/widgets/life/demo').sample();
    return require('../src/widgets/life/model').normalize(profile, now);
  }],
};

function capture(themeParameter = {}) {
  const result = {};
  const ids = new Set();
  for (const { category, script, studio } of originalEntries) {
    const [renderer, makeModel] = cases[category];
    const { configure, layouts, registry, reference } = require('../src/widgets/' + category + '/config');
    const specifications = layouts ?? registry;
    const render = require('../src/widgets/' + category + '/face')[renderer];
    const defaults = {};
    for (const family of Object.keys(reference)) {
      const { layout } = configure({ timezone: 'UTC', ...themeParameter }, family);
      assert.equal(specifications[layout]?.family, family, category + ' default');
      defaults[family] = layout;
    }
    for (const path of [script, studio]) {
      assert.ok(readFileSync(join(__dirname, '..', path), 'utf8').length);
    }
    const entries = {};
    for (const [layout, spec] of Object.entries(specifications)) {
      const { id, family } = spec;
      assert.ok(id && !ids.has(category + '/' + id), 'Duplicate or missing layout ID: ' + id);
      ids.add(category + '/' + id);
      let options = configure({ layout, timezone: 'UTC', ...themeParameter }, family);
      let model = makeModel(options, spec);
      if (category === 'countdown') {
        const d = require('../src/widgets/countdown/demo').sample(layout);
        ({ options, model } = require('../src/widgets/countdown/select')
          .widgetModel({ ...d.parameter, layout, ...themeParameter }, family, d.library, d.now, 'UTC'));
      }
      const commands = render(options, model, ...reference[family], 3);
      assert.ok(commands.length > 0, id);
      entries[layout] = {
        id, family,
        commands: createHash('sha256').update(JSON.stringify(commands)).digest('hex'),
      };
    }
    result[category] = { defaults, entries };
  }
  assert.equal(ids.size, 159);
  return result;
}

test('Original preserves all layout identities, defaults, and reference drawing commands', () => {
  assert.deepEqual(capture(), JSON.parse(readFileSync(fixturePath, 'utf8')));
});

test('Explicit Original preserves the same 159 layouts and reference commands', () => {
  assert.deepEqual(capture({theme:'original'}), JSON.parse(readFileSync(fixturePath, 'utf8')));
});
