const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const { matrix } = require('../src/font');
const { sizing, dotGeometry } = require('../src/sizing');
const { preferences, palette } = require('../src/theme');
const { providers } = require('../src/providers');

const defaults = { mode: 'auto', accent: 'mono', clock: '24h' };

test('matrix includes fixed-height rows and fits all supported families', () => {
  for (const family of ['small', 'medium', 'large', 'accessoryCircular']) {
    const size = sizing(family);
    for (const value of ['00:00', '23:59', '100%', '--']) {
      const rows = matrix(value);
      assert.equal(rows.length, 5);
      assert.ok(rows.every(row => row.length === rows[0].length));
      const { x, y, step, diameter } = dotGeometry(rows[0].length, 5, size);
      assert.ok(x >= 0 && y >= 0);
      assert.ok(x + (rows[0].length - 1) * step + diameter <= size.width);
      assert.ok(y + 4 * step + diameter <= size.height);
    }
  }
});

test('theme overrides are positional, validated and sourced from the brand kit', () => {
  assert.deepEqual(preferences(' nonsense, LAVENDER, 12h ', defaults), {
    mode: 'auto', accent: 'lavender', clock: '12h',
  });
  assert.equal(palette(defaults, true).surface, '#101010');
  assert.equal(palette(defaults, false).foreground, '#101010');
  assert.equal(palette({ ...defaults, accent: 'blue' }, false).fill, '#BEDCFF');
  assert.equal(palette({ ...defaults, accent: 'blue' }, false).value, '#101010');
  assert.equal(palette({ ...defaults, accent: 'lavender' }, true).value, '#C7B5FF');
  assert.equal(palette(defaults, true).value, '#FFFFFF');
});

test('clock formats midnight and noon and suggests the next minute', () => {
  for (const hours of [0, 12]) {
    const now = new Date(2026, 10, 29, hours, 5, 32, 200);
    const model = providers.clock(now, { clock: '12h' });
    assert.equal(model.value, '12:05');
    assert.equal(model.detail, hours === 0 ? 'AM' : 'PM');
    assert.equal(model.refresh.getTime(), new Date(2026, 10, 29, hours, 6).getTime());
  }
});

test('battery handles zero, charging, full and unavailable readings', () => {
  for (const [level, charging, value, detail] of [
    [0, false, '0%', 'BATTERY LEVEL'],
    [0.405, true, '41%', 'CHARGING'],
    [1, false, '100%', 'BATTERY LEVEL'],
    [-1, false, '--', 'UNAVAILABLE'],
    [NaN, false, '--', 'UNAVAILABLE'],
  ]) {
    const model = providers.battery(new Date(), defaults, {
      batteryLevel: () => level, isCharging: () => charging,
    });
    assert.equal(model.value, value);
    assert.equal(model.detail, detail);
  }
});

test('day and year progress follow local boundaries including leap years', () => {
  const start = new Date(2024, 0, 1);
  const end = new Date(2025, 0, 1);
  const midpoint = new Date((start.getTime() + end.getTime()) / 2);
  assert.equal(providers['year-progress'](start).value, '0%');
  assert.equal(providers['year-progress'](midpoint).value, '50%');
  assert.equal(providers['year-progress'](new Date(end - 1)).value, '99%');
  assert.equal(providers['year-progress'](end).value, '0%');
  const dayStart = new Date(2024, 2, 10);
  const dayEnd = new Date(2024, 2, 11);
  assert.equal(providers['day-progress'](new Date((+dayStart + +dayEnd) / 2)).value, '50%');
  assert.equal(providers['day-progress'](new Date(dayEnd - 1)).refresh.getTime(), +dayEnd);
});

for (const [entry, title] of Object.entries({
  clock: 'CLOCK',
  battery: 'BATTERY',
  'day-progress': 'DAY PROGRESS',
  'year-progress': 'YEAR PROGRESS',
})) {
  test(entry + ' standalone runs in a mocked widget and in-app preview', async () => {
    const source = readFileSync(join(__dirname, '../dist', entry + '.js'), 'utf8');
    for (const family of ['small', 'medium', 'large', null]) {
      const accent = family === 'medium' ? 'lavender' : 'blue';
      const accentColor = accent === 'lavender' ? '#C7B5FF' : '#BEDCFF';
      let rendered;
      let completed = false;
      class Widget {
        labels = [];
        images = [];
        setPadding() {}
        addSpacer() {}
        addText(text) {
          this.labels.push(text);
          return { centerAlignText() {} };
        }
        addImage(image) {
          this.images.push(image);
          return { centerAlignImage() {} };
        }
        async presentSmall() { rendered = this; }
      }
      class Dimension {
        constructor(...values) { this.values = values; }
      }
      await runInNewContext('(async () => {\n' + source + '\n})()', {
        args: { widgetParameter: 'dark,' + accent },
        config: { runsInWidget: Boolean(family), runsInApp: !family, widgetFamily: family },
        Device: {
          isUsingDarkAppearance: () => false,
          batteryLevel: () => 0.6,
          isCharging: () => false,
        },
        Script: {
          setWidget: widget => { rendered = widget; },
          complete: () => { completed = true; },
        },
        ListWidget: Widget,
        Color: Dimension,
        Font: { semiboldSystemFont: size => size },
        Rect: Dimension,
        Size: Dimension,
        DrawContext: class {
          colors = new Set();
          setFillColor(color) { this.color = color.values[0]; }
          fillEllipse() { this.colors.add(this.color); }
          getImage() { return { size: this.size, colors: this.colors }; }
        },
      });
      assert.ok(completed);
      assert.equal(rendered.labels[0], title);
      assert.equal(rendered.images.length, entry === 'clock' ? 1 : 2);
      assert.equal(rendered.images[0].size.values[0], family && family !== 'small' ? 234 : 116);
      assert.ok(rendered.images[0].colors.has(accentColor));
      assert.deepEqual(rendered.backgroundColor.values, ['#101010']);
      assert.ok(Number.isFinite(rendered.refreshAfterDate.getTime()));
    }
  });
}
