const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const { configure, layouts, editions, presets, reference } = require('../src/widgets/weather/config');
const { condition, normalize, getWeather } = require('../src/widgets/weather/provider');
const { forecastSlots, solarCycle, scaleFor, displayModel } = require('../src/widgets/weather/model');
const { renderWeather, gaugeLevels } = require('../src/widgets/weather/face');
const { icons } = require('../src/widgets/weather/icons');
const { example } = require('../src/widgets/weather/sample');

const { now, model } = example();
const epoch = ms => ms / 1000;
const providerData = {
  timezone: 'Asia/Kolkata',
  current: { time: epoch(now - 60000), temperature_2m: 24, weather_code: 2, is_day: 1 },
  hourly: { time: model.hourly.map(row => epoch(row.time)), temperature_2m: model.hourly.map(row => row.temperature),
    weather_code: model.hourly.map(() => 0), precipitation_probability: model.hourly.map(row => row.precipitationProbability) },
  daily: { time: model.daily.map(row => epoch(Date.parse(row.date + 'T00:00:00+05:30'))),
    sunrise: model.daily.map(row => epoch(row.sunrise)), sunset: model.daily.map(row => epoch(row.sunset)),
    temperature_2m_max: model.daily.map(row => row.high), temperature_2m_min: model.daily.map(row => row.low),
    weather_code: model.daily.map(() => 0) },
};

test('weather layout registry, exact icon sizes, WMO mapping, and configuration fallbacks', () => {
  assert.equal(Object.keys(layouts).length, 10);
  assert.equal(Object.keys(icons).length, 13);
  assert.ok(Object.values(icons).every(icon => icon.length === 9 && icon.every(row => /^[01]{9}$/.test(row))));
  for (const [code, isDay, icon] of [[0, true, 'sun'], [0, false, 'moon'], [2, false, 'partly-night'],
    [3, true, 'cloud'], [45, false, 'fog'], [55, true, 'drizzle'], [67, true, 'heavy'], [63, true, 'rain'],
    [71, true, 'snow'], [95, true, 'storm'], [77, false, 'snow'], [999, false, 'unknown']]) {
    assert.equal(condition(code, isDay), icon);
  }
  assert.equal(configure('forecast', 'small').layout, 'atmos-mini');
  assert.equal(configure('{bad', 'medium').layout, 'atmos');
  assert.equal(configure('sky').colorMode, 'adaptive');
  assert.equal(configure('rain-radar').colorMode, 'instrument');
  assert.equal(configure({ edition: 'lavender' }).colorMode, 'custom');
  assert.equal(configure({ brightness: -3, glow: 2 }).brightness, 0.2);
  assert.equal(configure({ brightness: -3, glow: 2 }).glow, 1);
});

test('normalized forecasts omit expired hours and preserve missing slots and local dates', () => {
  const data = normalize(providerData, { name: 'Bengaluru' }, now);
  assert.equal(data.current.time, now - 60000);
  assert.equal(data.fetchedAt, now);
  assert.equal(data.daily[0].date, '2026-11-29');
  const options = configure({ layout: 'forecast', units: { temperature: 'F' }, forecastMode: 'daily' });
  const at2359 = Date.parse('2026-11-29T23:59:00+05:30');
  const face = displayModel({ ...data, state: 'fresh' }, options, at2359);
  assert.equal(face.time(face.next.time), '00:00');
  assert.equal(face.temperature(-30), '-22');
  assert.equal(face.temperature(55), '131');
  assert.equal(face.daily[0].date, '2026-11-30');
  const missing = forecastSlots(data.hourly.slice(1), now, 2, data.location.timezone);
  assert.equal(missing[0].temperature, undefined);
  assert.equal(missing[1].temperature, 27);
  const newYork = Date.parse('2026-03-08T01:30:00-05:00');
  const elapsed = displayModel({ ...data, location: { timezone: 'America/New_York' } }, options, newYork);
  assert.equal(elapsed.time(elapsed.next.time), '03:00');
  assert.throws(() => normalize({ timezone: 'Asia/Kolkata', current: {} }, {}, now));
  assert.throws(() => normalize({ ...providerData, timezone: 'Invalid/Zone' }, {}, now));
});

test('solar uses the actual next sunrise and refuses to infer polar conditions', () => {
  const [today, tomorrow] = model.daily;
  assert.equal(solarCycle(today, tomorrow, today.sunrise - 1).event, today.sunrise);
  const during = solarCycle(today, tomorrow, now);
  assert.equal(during.event, today.sunset);
  assert.ok(during.progress > 0 && during.progress < 1);
  assert.equal(solarCycle(today, tomorrow, today.sunset).event, tomorrow.sunrise);
  assert.equal(solarCycle(today, {}, today.sunset).event, null);
  assert.equal(solarCycle({}, tomorrow, now), null);
});

test('probability and thermal charts distinguish zero, full, missing, and constant values', () => {
  for (const count of [40, 100]) {
    for (const p of [0, 1, 50, 70, 100, null]) {
      assert.equal(gaugeLevels(p, count).filter(Boolean).length, Math.round((p || 0) * count / 100));
    }
  }
  const chart = scaleFor([{ temperature: 20 }, {}, { temperature: 20 }], x => x);
  assert.deepEqual(chart.steps, [5, null, 5]);
  assert.ok(chart.high > chart.low);
  const face = displayModel({ ...model, hourly: [] }, configure('rain-gauge'), now);
  assert.ok(face.status.includes('PARTIAL DATA'));
  assert.equal(face.percent(face.next.precipitationProbability), '—');
});

test('provider cache handles fresh, stale, expired, malformed, and location denied cases', async () => {
  const cache = new Map();
  const calls = [];
  const io = {
    read: key => cache.get(key), write: (key, value) => cache.set(key, value),
    async location() { throw new Error('denied'); },
    async request(url) { calls.push(url); return providerData; },
  };
  const options = configure('sky');
  assert.equal((await getWeather(options, io, now)).state, 'fresh');
  assert.equal(calls.length, 1);
  assert.match(calls[0], /timeformat=unixtime/);
  const cached = await getWeather(options, io, now + 29 * 60000);
  assert.equal(cached.cached, true);
  assert.equal(calls.length, 1);
  io.request = async () => ({ timezone: 'bad' });
  const stale = await getWeather(options, io, now + 45 * 60000);
  assert.equal(stale.state, 'stale');
  assert.ok(displayModel(stale, { ...options, pureIcon: true }, now + 45 * 60000).status[0].includes('45M'));
  assert.equal((await getWeather(options, io, now + 361 * 60000)).state, 'unavailable');
  assert.equal((await getWeather(configure({ location: { mode: 'device' } }), io, now)).state, 'location');
  const bad = configure({ location: { mode: 'coordinates', latitude: 100, longitude: 1 } });
  assert.equal((await getWeather(bad, io, now)).state, 'location');
  io.request = async () => providerData;
  const invalidZone = await getWeather(configure({ location: { timezone: 'invalid' } }), io, now);
  assert.equal(invalidZone.invalidTimezone, true);
  io.location = async () => ({ latitude: 12.971234, longitude: 77.592222 });
  const device = configure({ location: { mode: 'device' } });
  await getWeather(device, io, now);
  assert.equal(cache.get('device-location').latitude, 12.97);
  io.location = async () => { throw new Error('denied'); };
  assert.equal((await getWeather(device, io, now)).cachedLocation, true);
  assert.equal((await getWeather(configure({ location: { mode: 'device', allowCachedLocation: false } }), io, now)).state, 'location');
});

test('all 240 fixed appearance combinations fit both native reference and constrained sizes', () => {
  for (const [layout, { family }] of Object.entries(layouts)) {
    for (const edition of Object.keys(editions)) for (const preset of Object.keys(presets)) {
      const options = configure({ layout, edition, preset, colorMode: 'custom', units: { temperature: 'F' } });
      const { now, model } = example({ temperature: 55 });
      const [width, height] = reference[family];
      for (const [w, h, scale] of [[width, height, 3], [width * 0.89, height * 0.89, 2]]) {
        const face = renderWeather(options, displayModel(model, options, now), w, h, scale);
        assert.ok(face.some(item => item.color === editions[edition] && item.alpha === options.brightness), layout);
        for (const item of face) {
          assert.ok(item.x >= 0 && item.y >= 0 && item.x + item.w <= w + 0.01 && item.y + item.h <= h + 0.01,
            layout + ' ' + JSON.stringify(item));
        }
      }
    }
  }
});

test('all icons, alternate modes, providers and layouts render via the standalone Scriptable entry', async () => {
  const source = readFileSync(join(__dirname, '../dist/Tilo-Weather.js'), 'utf8');
  for (const [layout, { family }] of Object.entries(layouts)) {
    let widget;
    let completed = false;
    class Widget {
      setPadding() {}
      addSpacer() {}
      addImage(image) { this.image = image; return { applyFittingContentMode() {}, centerAlignImage() {} }; }
    }
    const requests = [];
    await runInNewContext('(async () => {\n' + source + '\n})()', {
      config: { widgetFamily: family, runsInWidget: true },
      args: { widgetParameter: JSON.stringify({ layout, gaugeMode: 'matrix', forecastMode: 'daily', thermalHours: 24 }) },
      Device: { screenSize: () => ({ width: 390, height: 844 }), screenScale: () => 3 },
      Script: { setWidget: value => { widget = value; }, complete: () => { completed = true; } },
      Request: class { constructor(url) { requests.push(url); } async loadJSON() { return providerData; } },
      FileManager: { local: () => ({ joinPath: (...parts) => parts.join('/'), cacheDirectory: () => '/tmp' }) },
      ListWidget: Widget, Size: class {}, Color: class {}, Rect: class {}, Path: class { addRoundedRect() {} },
      Font: { regularMonospacedSystemFont() {} },
      DrawContext: class {
        setFillColor() {} fillRect() {} addPath() {} fillPath() {}
        setFont() {} setTextColor() {} setTextAlignedLeft() {} setTextAlignedCenter() {}
        setTextAlignedRight() {} drawTextInRect() {}
        getImage() { return { retina: this.respectScreenScale, opaque: this.opaque }; }
      },
    });
    assert.ok(completed && widget.image.retina && widget.image.opaque);
    assert.equal(requests.length, 1);
    assert.equal(widget.url, 'https://open-meteo.com/');
  }
  const options = configure({ layout: 'sky', colorMode: 'adaptive', pureIcon: true });
  for (const icon of Object.keys(icons)) {
    const { now, model } = example({ icon });
    const face = renderWeather(options, displayModel(model, options, now), 158, 158, 3);
    assert.ok(face.some(item => item.type === 'rect' && item.alpha === 1));
  }
});
