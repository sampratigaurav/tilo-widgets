const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const { configure, editions, layouts, original, presets, reference } = require('../src/widgets/clock/config');
const { clockModel, zonedTime } = require('../src/widgets/clock/time');
const { glyphs } = require('../src/typography/glyphs');
const { drawFace, ringLevels } = require('../src/widgets/clock/face');
const { deviceSize } = require('../src/platform/scriptable/image');

const sample = new Date('2026-11-29T13:51:00Z');

test('approved 5×7 bitmaps, registry, and layout-specific defaults', () => {
  assert.equal(Object.keys(glyphs).length, 13);
  for (const bitmap of Object.values(glyphs)) {
    assert.equal(bitmap.length, 7);
    assert.ok(bitmap.every(row => /^[01]{5}$/.test(row)));
  }
  assert.equal(glyphs['0'].join('/'), '01110/10001/10011/10101/11001/10001/01110');
  assert.equal(glyphs.M.join('/'), '10001/11011/10101/10101/10001/10001/10001');
  assert.equal(Object.keys(layouts).length, 8);
  assert.equal(configure(null, 'small').layout, 'stack');
  assert.equal(configure(null, 'medium').layout, 'signature');
  assert.equal(configure('modular').glow, 0.15);
  assert.equal(configure('dual').format, '24h');
  assert.equal(configure('timeline').showDate, true);
  assert.equal(configure('orbit', 'small').layout, 'stack');
  assert.equal(configure('{bad').layout, 'signature');
  assert.equal(configure({ preset: 'constructor', edition: 'toString' }).color, '#FFFFFF');
  assert.equal(configure({ glow: 2, brightness: 0.1, roundness: 1 }).glow, 1);
  assert.equal(configure({ glow: 2, brightness: 0.1, roundness: 1 }).brightness, 0.2);
  assert.equal(configure({ glow: 2, brightness: 0.1, roundness: 1 }).roundness, 0.5);
  assert.equal(configure({ color: '#f0a912' }).color, '#f0a912');
});

test('every hour and minute formats in both modes and aligns the refresh request', () => {
  for (const format of ['12h', '24h']) {
    const options = configure({ format, timezone: 'UTC' });
    for (let h = 0; h < 24; h++) {
      for (let m = 0; m < 60; m++) {
        const instant = new Date(Date.UTC(2026, 10, 29, h, m, 59, 999));
        const { primary, refresh } = clockModel(instant, options);
        assert.equal(primary.hour, String(format === '12h' ? h % 12 || 12 : h).padStart(2, '0'));
        assert.equal(primary.minutes, String(m).padStart(2, '0'));
        assert.equal(primary.period, format === '24h' ? '' : h < 12 ? 'AM' : 'PM');
        assert.equal(+refresh, +instant + 1);
      }
    }
  }
});

test('timezones use the same instant, separate calendar dates, DST, and a marked fallback', () => {
  const options = configure({ layout: 'dual', timezone: 'Asia/Tokyo', secondaryTimezone: 'America/Los_Angeles' });
  const model = clockModel(new Date('2026-11-29T18:21:00Z'), options);
  assert.equal(model.primary.date, 'MON / 30 NOV');
  assert.equal(model.secondary.date, 'SUN / 29 NOV');
  assert.equal(model.difference, '-17:00');
  const ny = instant => zonedTime(new Date(instant), 'America/New_York', options);
  assert.equal(ny('2026-03-08T06:59:00Z').offsetText, '-05:00');
  assert.equal(ny('2026-03-08T07:00:00Z').offsetText, '-04:00');
  assert.equal(ny('2026-11-01T05:59:00Z').offsetText, '-04:00');
  assert.equal(ny('2026-11-01T06:00:00Z').offsetText, '-05:00');
  const fallback = clockModel(sample, configure({ timezone: 'Invalid/Zone' }));
  assert.equal(fallback.primary.zone, 'LOCAL*');
  assert.ok(drawFace(configure({ timezone: 'Invalid/Zone' }), fallback, 338, 158)
    .some(item => item.text === 'TZ FALLBACK'));
});

test('minute graphics match all 60 elapsed counts and trail wraps at midnight', () => {
  for (let minute = 0; minute < 60; minute++) {
    assert.equal(ringLevels(minute, 'progress').filter(Boolean).length, minute);
    const position = ringLevels(minute, 'position');
    assert.equal(position.filter(Boolean).length, 1);
    assert.equal(position[minute], 1);
    const trail = ringLevels(minute, 'trail');
    assert.equal(trail.filter(Boolean).length, 12);
    assert.equal(trail[minute], 1);
    assert.equal(trail[(minute + 59) % 60], 11 / 12);
    const options = configure({ layout: 'timeline', timezone: 'UTC', glow: 0 });
    const instant = new Date(Date.UTC(2026, 10, 29, 13, minute));
    const strip = drawFace(options, clockModel(instant, options), 338, 158, 3)
      .filter(item => item.type === 'rect' && Math.abs(item.y + item.h - 130) < 0.01);
    assert.equal(strip.length, 60);
    assert.equal(strip.filter(item => item.color === options.color).length, minute);
  }
});

test('all 192 combinations fit reference and edge sizes with all metadata combinations', () => {
  for (const [layout, { family }] of Object.entries(layouts)) {
    for (const edition of Object.keys(editions)) {
      for (const preset of Object.keys(presets)) {
        for (const showDate of [false, true]) {
          for (const showTimezone of [false, true]) {
            const options = configure({ layout, edition, preset, showDate, showTimezone, timezone: 'Asia/Kolkata' });
            const model = clockModel(sample, options);
            for (const [w, h, density] of [
              [...reference[family], 3],
              [...deviceSize({ width: 320, height: 568 }, family), 2],
              [...deviceSize({ width: 440, height: 956 }, family), 3],
              [...deviceSize({ width: 500, height: 1000 }, family), 2],
            ]) {
              const commands = drawFace(options, model, w, h, density);
              assert.ok(commands.some(item => item.color === editions[edition] && item.alpha === options.brightness));
              for (const item of commands) {
                assert.ok(item.x >= -0.001 && item.y >= -0.001, layout);
                assert.ok(item.x + item.w <= w + 0.001 && item.y + item.h <= h + 0.001, layout);
                if (item.type === 'rect') {
                  assert.ok(Math.abs(item.x * density - Math.round(item.x * density)) < 0.001);
                }
              }
            }
          }
        }
      }
    }
  }
});

test('zero and full glow, dim cores, inactive visibility, and two colon pixels', () => {
  const options = configure({ layout: 'compact', timezone: 'UTC', showInactivePixels: false, glow: 0 });
  const model = clockModel(sample, options);
  const render = overrides => drawFace({ ...options, ...overrides }, model, 158, 158, 3);
  const classic = render({});
  assert.ok(classic.every(item => item.color !== original.inactive));
  const sizes = classic.filter(item => item.type === 'rect' && item.alpha === 1 && item.w > 3 && item.w < 5);
  const centerDots = sizes.filter(item => item.x + item.w / 2 > 75 && item.x + item.w / 2 < 83);
  assert.equal(centerDots.length, 2);
  assert.ok(render({ glow: 1 }).length > classic.length);
  assert.ok(render({ brightness: 0.2 }).some(item => item.alpha === 0.2));
});

test('the standalone uses the native high-resolution drawing APIs for all eight faces', async () => {
  const source = readFileSync(join(__dirname, '../dist/Tilo-Clock.js'), 'utf8');
  for (const [layout, { family }] of Object.entries(layouts)) {
    for (const widgetMode of [true, false]) {
      let rendered;
      let completed = false;
      class Size {
        constructor(width, height) { Object.assign(this, { width, height }); }
      }
      class Widget {
        setPadding() {}
        addSpacer() {}
        addImage(image) { this.image = image; return { applyFittingContentMode() {}, centerAlignImage() {} }; }
        async presentMedium() { assert.equal(family, 'medium'); rendered = this; }
        async presentSmall() { assert.equal(family, 'small'); rendered = this; }
      }
      await runInNewContext('(async () => {\n' + source + '\n})()', {
        args: { widgetParameter: JSON.stringify({ layout, edition: 'amber', timezone: 'UTC' }) },
        config: { runsInWidget: widgetMode, runsInApp: !widgetMode, widgetFamily: widgetMode ? family : null },
        Device: { screenSize: () => new Size(390, 844), screenScale: () => 3 },
        Script: { setWidget: widget => { rendered = widget; }, complete: () => { completed = true; } },
        ListWidget: Widget, Size, Color: class {}, Rect: class {},
        Path: class { addRoundedRect() {} },
        Font: { regularMonospacedSystemFont() {} },
        DrawContext: class {
          setFillColor() {} fillRect() {} addPath() {} fillPath() {}
          setFont() {} setTextColor() {} setTextAlignedLeft() {} setTextAlignedCenter() {}
          setTextAlignedRight() {} drawTextInRect() {}
          getImage() { return { size: this.size, retina: this.respectScreenScale }; }
        },
      });
      assert.ok(completed);
      assert.equal(rendered.image.retina, true);
      assert.equal(rendered.image.size.width, reference[family][0]);
      assert.equal(rendered.refreshAfterDate.getTime() % 60000, 0);
    }
  }
});
