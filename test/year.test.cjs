const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const { calendar, yearAt, leap, monthLengths, percentage } = require('../src/core/year-calendar');
const { configure, layouts, presets, editions, reference } = require('../src/widgets/year/config');
const { renderYear } = require('../src/widgets/year/face');
const { dayCells, weekCells, ringCells, particles } = require('../src/widgets/year/components');

test('the reference date and every day of a common and leap year conserve counts', () => {
  const ref = calendar(2026, 11, 29);
  assert.deepEqual([ref.totalDays, ref.dayOfYear, ref.completedDays, ref.futureDays, ref.daysIncludingToday], [365,333,332,32,33]);
  assert.equal(percentage(ref.fraction, 2), '90.96%');
  assert.equal(percentage(ref.fraction), '91%');
  assert.equal(ref.isoWeek, 48);
  assert.equal(ref.completedMonths, 10);
  assert.equal(ref.monthProgress, 28 / 30);
  for (const year of [2026, 2028, 2100, 2400]) {
    let passed = 0;
    const expected = [2028, 2400].includes(year) ? 366 : 365;
    assert.equal(leap(year), expected === 366);
    for (const [index, length] of monthLengths(year).entries()) {
      for (let d = 1; d <= length; d++) {
        const data = calendar(year, index + 1, d);
        assert.equal(data.completedDays, passed++);
        assert.equal(data.completedDays + data.futureDays + 1, expected);
        assert.equal(data.daysIncludingToday, data.futureDays + 1);
        assert.equal(data.months[index].fraction, (d - 1) / length);
        assert.equal(data.completedMonths, index);
        for (const p of [0,1,2]) assert.ok(parseFloat(percentage(data.fraction, p)) < 100);
        const banks = particles(data.fraction);
        assert.equal(banks.upper + banks.lower, 54);
      }
    }
    assert.equal(passed, expected);
  }
  assert.equal(percentage(calendar(2028, 12, 31).fraction, 2), '99.73%');
  assert.equal(calendar(2029, 1, 1).completedDays, 0);
  assert.throws(() => calendar(2100, 2, 29));
  assert.throws(() => calendar(2028, 4, 31));
});

test('weeks align to real weekdays, ISO rollover and 54-column cases', () => {
  const iso = calendar(2021, 1, 1);
  assert.deepEqual([iso.isoYear, iso.isoWeek, iso.weekday], [2020, 53, 4]);
  assert.equal(calendar(2021, 1, 3, 'sunday').weekday, 0);
  const cases = [calendar(2012, 12, 31, 'monday'), calendar(2000, 12, 31, 'sunday')];
  for (const model of cases) {
    assert.equal(model.weekColumns, 54);
    const cells = weekCells(model.totalDays, model.offset);
    assert.equal(cells.length, 366);
    assert.deepEqual(cells[365], { index: 365, col: 53, row: 0 });
    assert.equal(cells[0].row, 6);
  }
});

test('the next local or fixed-zone midnight honors DST and year rollover', () => {
  const fixed = (iso, timezone) => yearAt(new Date(iso), configure({ timezone }));
  const west = fixed('2027-01-01T06:00:00Z', 'America/Los_Angeles');
  assert.equal(west.year, 2026);
  assert.equal(west.refresh.toISOString(), '2027-01-01T08:00:00.000Z');
  assert.equal(fixed('2027-01-01T06:00:00Z', 'Asia/Kolkata').year, 2027);
  assert.equal(fixed('2026-03-08T05:00:00Z', 'America/New_York').refresh.toISOString(), '2026-03-09T04:00:00.000Z');
  assert.equal(fixed('2026-11-01T04:00:00Z', 'America/New_York').refresh.toISOString(), '2026-11-02T05:00:00.000Z');
  assert.equal(fixed('2026-11-01T04:00:00Z', 'No/Such_Zone').timezoneFallback, true);
  const now = new Date(2026, 10, 29, 21, 30);
  assert.equal(+yearAt(now, configure('epoch')).refresh, +new Date(2026, 10, 30));
});

test('sequential and interleaved rings place each day once, without core overlap in tested sizes', () => {
  for (const total of [365,366]) {
    assert.equal(dayCells(total, 37).length, total);
    assert.equal(dayCells(total, 21).at(-1).row, 17);
    const cells = ringCells(total, 79, 79);
    assert.equal(new Set(cells.map(cell => cell.index)).size, total);
    assert.deepEqual([cells[0].x, cells[0].y], [79,35]);
    for (const grid of [1.78, 2, 2.67, 3]) {
      const px = v => Math.round(v * grid);
      const geometry = cells.map(({ x, y, size }) => [px(x - size / 2), px(y - size / 2), px(x + size / 2), px(y + size / 2)]);
      for (let i = 0; i < geometry.length; i++) for (let j = i + 1; j < geometry.length; j++) {
        const [x,y,X,Y] = geometry[i];
        const [a,b,A,B] = geometry[j];
        assert.ok(x >= A || X <= a || y >= B || Y <= b);
      }
    }
  }
});

test('semantic dots, remaining mode, pure display, and partial segments affect actual drawing', () => {
  const model = calendar(2028, 2, 29);
  const epoch = overrides => renderYear(configure({ layout: 'epoch', preset: 'classic', ...overrides }), model, 338, 158, 3);
  const rects = face => face.filter(item => item.type === 'rect');
  const count = (face, color) => rects(face).filter(item => item.color === color).length;
  assert.equal(count(epoch({}), '#FFFFFF'), 59);
  assert.equal(count(epoch({}), '#C7B5FF'), 1);
  assert.equal(count(epoch({}), '#1B1B1B'), 306);
  assert.equal(count(epoch({ direction: 'remaining' }), '#FFFFFF'), 306);
  assert.equal(count(epoch({ showInactivePixels: false }), '#1B1B1B'), 0);
  assert.equal(epoch({ pureDisplay: true }).filter(item => item.type === 'text').length, 0);
  assert.equal(count(epoch({ todayMarker: 'outline' }), '#000000'), 1);
  assert.equal(count(epoch({ todayMarker: 'inset' }), '#C7B5FF'), 1);
  const halo = epoch({ todayMarker: 'halo', glow: 0.5 });
  assert.ok(halo.filter(item => item.color === '#C7B5FF').length > 1);
  const countFace = remainingMode => renderYear(configure({ layout:'countdown', remainingMode }), model, 158, 158, 3);
  assert.ok(countFace('include-today').some(item => item.text === 'INCLUDING TODAY'));
  assert.ok(countFace('exclude-today').some(item => item.text === 'AFTER TODAY'));
  const bars = allowPartialSegments => renderYear(configure({ layout:'percent', preset:'classic', allowPartialSegments }), model, 158, 158, 3)
    .filter(item => item.type === 'rect' && item.y === 119 && item.color === '#FFFFFF');
  assert.equal(bars(true).length, bars(false).length + 1);
  assert.ok(bars(true).at(-1).w < bars(true)[0].w);
  const hidden = renderYear(configure({ layout:'countdown', showHeader:false, showFooter:false }), calendar(2028, 12, 31), 158, 158, 3);
  assert.equal(hidden.filter(item => item.type === 'text').length, 0);
  assert.ok(hidden.some(item => item.color === '#FFFFFF'));
});

test('all 288 fixed combinations render within native and smaller sizes', () => {
  assert.equal(Object.keys(layouts).length, 12);
  assert.equal(configure('epoch', 'small').layout, 'epoch-mini');
  assert.equal(configure('invalid').layout, 'epoch');
  const nested = configure({ layout: 'countdown', calendar: { timezone: 'UTC' }, countdown: { remainingMode: 'include-today' },
    appearance: { glowIntensity: 0.8 }, glow: 0.2, progress: { heroPrecision: 2 } });
  assert.equal(nested.timezone, 'UTC');
  assert.equal(nested.remainingMode, 'include-today');
  assert.equal(nested.glow, 0.2);
  assert.equal(nested.heroPrecision, 2);
  for (const [layout, { family }] of Object.entries(layouts)) {
    for (const edition of Object.keys(editions)) for (const preset of Object.keys(presets)) {
      const options = configure({ layout, edition, preset });
      const model = calendar(2026, 11, 29);
      const [w, h] = reference[family];
      for (const [width, height, density] of [[w,h,3], [Math.ceil(w * 0.89), Math.ceil(h * 0.89), 2]]) {
        const commands = renderYear(options, model, width, height, density);
        assert.ok(commands.length > 0);
        assert.ok(commands.some(item => item.color === editions[edition]));
        for (const item of commands) {
          assert.ok(item.x >= 0 && item.y >= 0 && item.x + item.w <= width + 0.01 &&
            item.y + item.h <= height + 0.01, layout + ' ' + JSON.stringify(item));
        }
      }
    }
  }
});

test('all standalone layouts exercise the offline high-resolution native drawing path', async () => {
  const source = readFileSync(join(__dirname, '../dist/Tilo-Year.js'), 'utf8');
  for (const [layout, { family }] of Object.entries(layouts)) {
    let widget;
    let completed = false;
    class Widget {
      setPadding() {}
      addSpacer() {}
      addImage(image) { this.image = image; return { applyFittingContentMode() {}, centerAlignImage() {} }; }
    }
    await runInNewContext('(async () => {\n' + source + '\n})()', {
      config: { widgetFamily: family, runsInWidget: true },
      args: { widgetParameter: JSON.stringify({ layout, timezone: 'UTC' }) },
      Device: { screenSize: () => ({ width: 390, height: 844 }), screenScale: () => 3 },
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
    assert.equal(widget.refreshAfterDate.toISOString().slice(11), '00:00:00.000Z');
  }
});
