const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const { configure, layouts, editions, presets, reference, patterns } = require('../src/widgets/battery/config');
const { batteryReading, batteryModel, getBatteryData, segmentFraction, ringActiveCount, matrixCells,
  needlePoint } = require('../src/widgets/battery/model');
const { renderBattery } = require('../src/widgets/battery/face');
const { icons } = require('../src/widgets/battery/icons');

const date = new Date('2026-11-29T08:21:00Z');
function sample(value, state, options) {
  return batteryModel(batteryReading(value === null ? null : value / 100, state, 'IPHONE', date), options);
}

test('all integer battery levels preserve zero, points, state precedence and refresh', () => {
  const options = configure('power');
  for (let value = 0; value <= 100; value++) {
    const result = sample(value, 'discharging', options);
    assert.equal(result.value, value);
    assert.equal(result.available, true);
    assert.equal(result.depleted, 100 - value);
    assert.equal(result.displayFraction, value / 100);
    assert.equal(result.semanticState, value <= 10 ? 'critical' : value <= 20 ? 'low' : 'normal');
    assert.equal(result.refreshMinutes, value <= 20 ? 10 : 15);
  }
  for (const level of [-1, -0.001, 1.01, null, undefined, NaN, Infinity, '0.8']) {
    assert.equal(batteryModel(batteryReading(level, 'full', 'IPHONE', date), options).semanticState, 'unavailable');
  }
  const charging = sample(5, 'charging', options);
  const full = sample(100, 'full', options);
  assert.ok(charging.critical && charging.low);
  assert.equal(charging.semanticState, 'charging');
  assert.equal(charging.refreshMinutes, 5);
  assert.equal(full.semanticState, 'full');
  assert.equal(full.refreshMinutes, 15);
  assert.equal(sample(100, 'unknown', options).status, 'POWER STATE UNKNOWN');
  assert.equal(sample(100, 'discharging', options).status, 'DISCHARGING');
  assert.equal(sample(null, 'charging', options).refreshMinutes, 15);
  const reading = getBatteryData({ batteryLevel: () => 0.7849, isFullyCharged() { throw Error('unavailable'); },
    isCharging: () => true, isDischarging: () => true, isPad: () => true }, date);
  assert.equal(reading.percentage, 78);
  assert.equal(reading.state, 'charging');
  assert.equal(reading.deviceLabel, 'IPAD');
  assert.equal(reading.lowPowerMode, null);
  assert.equal(reading.sampledAt, date.toISOString());
});

test('patterns, segment geometry, ring cap and needle endpoints are exact', () => {
  for (const cols of [10, 20]) {
    for (const pattern of patterns) {
      const cells = matrixCells(cols, pattern);
      assert.equal(cells.length, 100);
      assert.equal(new Set(cells.map(({ x, y }) => x + '/' + y)).size, 100);
      assert.ok(cells.every(({ x, y }) => x >= 0 && x < cols && y >= 0 && y < 100 / cols));
    }
    assert.deepEqual(matrixCells(cols, 'vertical')[1], { x: 0, y: 1 });
    assert.deepEqual(matrixCells(cols, 'reverse')[0], { x: cols - 1, y: 100 / cols - 1 });
    assert.deepEqual(matrixCells(cols, 'serpentine')[cols], { x: cols - 1, y: 1 });
  }
  for (let percentage = 0; percentage <= 100; percentage++) {
    for (const count of [10, 20, 25, 40, 60]) {
      const fractions = Array.from({ length: count }, (_, i) => segmentFraction(percentage, count, i));
      assert.ok(Math.abs(fractions.reduce((a, b) => a + b, 0) - percentage * count / 100) < 0.000001);
      assert.ok(fractions.filter(value => value > 0 && value < 1).length <= 1);
      assert.equal(ringActiveCount(percentage, count), Math.min(percentage === 100 ? count : count - 1, Math.round(percentage * count / 100)));
    }
  }
  const needle = percentage => {
    const point = needlePoint(89, 107, 53, percentage);
    return [Math.round(point.x), Math.round(point.y)];
  };
  assert.deepEqual(needle(0), [36,107]);
  assert.deepEqual(needle(50), [89,54]);
  assert.deepEqual(needle(100), [142,107]);
  const arc = Array.from({ length: 51 }, (_, i) => needlePoint(89, 107, 64, i * 2));
  for (let i = 1; i < arc.length; i++) {
    assert.ok(Math.max(Math.abs(arc[i].x - arc[i - 1].x), Math.abs(arc[i].y - arc[i - 1].y)) >= 2.78);
  }
});

test('registry, thresholds, target, custom modes and exact bitmap library validate', () => {
  assert.equal(Object.keys(icons).length, 9);
  assert.ok(Object.values(icons).every(rows => rows.length === 9 && rows.every(row => /^[01]{9}$/.test(row))));
  assert.equal(Object.keys(layouts).length, 12);
  assert.equal(configure('voltage').colorMode, 'instrument');
  assert.equal(configure('not-a-layout').layout, 'power');
  assert.equal(configure('reactor', 'small').layout, 'power-mini');
  assert.deepEqual(configure({ thresholds: { low: 4, critical: 50 } }).thresholds, { low: 4, critical: 3 });
  assert.equal(configure({ layout: 'bolt', chargeTarget: { enabled: true } }).chargeTarget.enabled, false);
  const custom = configure({ appearance: { primaryColor: '#CAFE00', glowIntensity: 0.8 }, glow: 0.2 });
  assert.equal(custom.colorMode, 'custom');
  assert.equal(custom.glow, 0.2);
  assert.equal(sample(4, 'charging', custom).color, '#CAFE00');
  assert.equal(sample(4, 'charging', configure('voltage')).color, '#FF7373');
  assert.equal(sample(4, 'charging', configure('power')).color, '#74FF98');
  const target = configure({ layout: 'dynamo', chargeTarget: { enabled: true, percentage: 82 } });
  assert.equal(sample(62, 'charging', target).targetDifference, 18);
  assert.equal(sample(97, 'charging', target).targetDifference, 0);
  assert.equal(sample(null, 'charging', target).target, null);
});

test('exact cell render counts and vertically partial cartridge and stack obey the model', () => {
  for (const [layout, dims] of [['cell', [338,158]], ['cell-mini', [158,158]]]) {
    for (const fillDirection of patterns) for (const value of [0, 1, 63, 78, 99, 100]) {
      const options = configure({ layout, fillDirection, pureDisplay: true, preset: 'classic', colorMode: 'monochrome' });
      const face = renderBattery(options, sample(value, 'discharging', options), ...dims, 3);
      assert.equal(face.filter(item => item.type === 'text').length, 0);
      assert.equal(face.filter(item => item.color === '#FFFFFF').length, value);
      assert.equal(face.filter(item => item.color === '#1B1B1B').length, 100 - value);
    }
  }
  for (const layout of ['cartridge', 'stack']) {
    const options = configure({ layout, preset: 'classic' });
    const face = renderBattery(options, sample(78, 'discharging', options), 158, 158, 3);
    const active = face.filter(item => item.type === 'rect' && item.color === '#FFFFFF');
    assert.equal(active.length, 8);
    assert.ok(active[0].y > active[7].y && active[7].h < active[0].h);
  }
});

test('all 288 appearance combinations fit; all layouts preserve unavailable status in pure mode', () => {
  for (const [layout, { family }] of Object.entries(layouts)) {
    const [w,h] = reference[family];
    for (const edition of Object.keys(editions)) for (const preset of Object.keys(presets)) {
      const options = configure({ layout, edition, preset, colorMode: 'custom' });
      for (const value of [8, 78, 100]) {
        const face = renderBattery(options, sample(value, 'discharging', options), w, h, 3);
        assert.ok(face.some(item => item.color === editions[edition]), layout);
        for (const item of face) assert.ok(item.x >= 0 && item.y >= 0 && item.x + item.w <= w + 0.05 &&
          item.y + item.h <= h + 0.05, layout + ' ' + JSON.stringify(item));
      }
    }
    const options = configure({ layout, pureDisplay: true, showStatus: false, showLastUpdated: true });
    const face = renderBattery(options, sample(null, 'unknown', options), w * 0.89, h * 0.89, 2);
    assert.ok(face.some(item => item.text === 'DATA UNAVAILABLE'));
  }
});

test('all standalone layouts render via the offline native path and request charging refresh', async () => {
  const source = readFileSync(join(__dirname, '../dist/Tilo-Battery.js'), 'utf8');
  for (const [layout, { family }] of Object.entries(layouts)) {
    let widget;
    let completed = false;
    class Widget {
      setPadding() {}
      addSpacer() {}
      addImage(image) { this.image = image; return { applyFittingContentMode() {}, centerAlignImage() {} }; }
    }
    const start = Date.now();
    await runInNewContext('(async () => {\n' + source + '\n})()', {
      config: { widgetFamily: family, runsInWidget: true }, args: { widgetParameter: layout },
      Device: { batteryLevel: () => 0.78, isCharging: () => true, isFullyCharged: () => false,
        screenSize: () => ({ width: 390, height: 844 }), screenScale: () => 3 },
      Script: { setWidget: value => { widget = value; }, complete: () => { completed = true; } },
      ListWidget: Widget, Size: class {}, Color: class {}, Rect: class {},
      Path: class { addRoundedRect() {} }, Font: { regularMonospacedSystemFont() {} },
      DrawContext: class {
        setFillColor() {} fillRect() {} addPath() {} fillPath() {}
        setFont() {} setTextColor() {} setTextAlignedLeft() {} setTextAlignedCenter() {}
        setTextAlignedRight() {} drawTextInRect() {}
        getImage() { return { retina: this.respectScreenScale, opaque: this.opaque }; }
      },
    });
    assert.ok(completed && widget.image.retina && widget.image.opaque);
    assert.ok(+widget.refreshAfterDate >= start + 300000 && +widget.refreshAfterDate <= Date.now() + 300000);
  }
});
