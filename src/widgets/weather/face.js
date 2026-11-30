const { renderFace } = require('../../rendering/overrides');
const { drawing } = require('../../rendering/drawing');
const { resolveGlyphs } = require('../../typography/glyphs');
const { icons } = require('./icons');
const { original: originalTokens, editions: originalEditions, metrics } = require('./config');
const { conditionLabels } = require('./model');

const extraWeatherGlyphs = {
  '-': ['000', '000', '000', '111', '000', '000', '000'],
  '—': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '°': ['111', '101', '111'],
  '%': ['11001', '11010', '00100', '01000', '10110', '00110', '00000'],
};

const valid = Number.isFinite;

function gaugeLevels(probability, count) {
  const lit = valid(probability) ? Math.max(0, Math.min(count, Math.round(probability * count / 100))) : 0;
  return Array.from({ length: count }, (_, index) => index < lit ? 1 : 0);
}

function renderWeather(options, m, width, height, density = 2) {
  return renderFace('weather', options, m, width, height, density,
    () => renderDefault(options, m, width, height, density));
}

function renderDefault(options, m, width, height, density = 2) {
  const original = options.theme?.tokens ?? originalTokens;
  const weatherGlyphs = { ...resolveGlyphs(options), ...extraWeatherGlyphs };
  const editions = options.theme?.editions ?? originalEditions;
  const iconColors = {
    sun: editions.amber, cloud: original.dim, rain: editions['ice-blue'], moon: editions.lavender,
    partly: original.white, storm: editions.lavender, snow: original.white, fog: original.dim,
    wind: editions['ice-blue'], heavy: editions['ice-blue'], drizzle: editions['ice-blue'],
    unknown: original.secondary, 'partly-night': editions.lavender,
  };
  const base = options.colorMode === 'custom' ? options.color : original.white;
  const accents = ['instrument', 'adaptive'].includes(options.colorMode);
  const rain = accents ? editions['ice-blue'] : base;
  const solar = accents ? editions.amber : base;
  const night = options.theme?.presets.night ?? { glow: 0.15, brightness: 0.45 };
  const settings = m.themeNight ? { ...options, glow: night.glow, brightness: Math.min(options.brightness, night.brightness) } : options;
  const hasStatus = m.status.length > 0;
  // Reserve a footer for mandatory messages before drawing the face.
  const canvasHeight = hasStatus ? height * (141 / 158) : height;
  const draw = drawing({ ...settings, color: base }, width, canvasHeight, density);
  const { label, led, rule, physicalPixel } = draw;
  const pill = (x, y, w, h, level, color = base) => led(x, y, w, h, level, 0, color, settings.glow * 0.32);
  const pixel = (x, y, d, on, color = base) => led(x, y, d, d, on, settings.roundness * d, color);
  const light = (text, x, y, w, size = 11, align = 'left') => label(text, x, y, w, size, align, base);
  const city = m.location.toUpperCase();
  const condition = conditionLabels[m.currentIcon];
  const highLow = 'H ' + m.tempLabel(m.today.high) + ' / L ' + m.tempLabel(m.today.low);
  const unit = options.units.temperature;

  function bitmap(rows, x, y, d, color) {
    rows.forEach((line, r) => Array.from(line).forEach((cell, c) =>
      pixel(x + c * d * 1.24, y + r * d * 1.24, d, Number(cell), color)));
  }

  function numeral(value, x, y, w, h, preferred, align = 'center') {
    const chars = Array.from(value);
    const ratios = chars.map(char => char === '°' ? 0.58 : char === '%' ? 0.42 : 1);
    const units = chars.map((char, i) => ((weatherGlyphs[char][0].length - 1) * 1.24 + 1) * ratios[i]);
    const full = units.reduce((a, b) => a + b, 0) + (units.length - 1) * 1.12;
    const d = Math.min(preferred, w / full, h / 8.44);
    let left = x + (align === 'center' ? (w - full * d) / 2 : 0);
    const top = y + (h - d * 8.44) / 2;
    chars.forEach((char, index) => {
      const dot = d * ratios[index];
      const offset = char === '%' ? (8.44 * d - 8.44 * dot) * 0.82 : 0;
      bitmap(weatherGlyphs[char], left, top + offset, dot, base);
      left += (units[index] + 1.12) * d;
    });
  }

  function icon(code, x, y, footprint) {
    const selected = icons[code] ? code : 'unknown';
    bitmap(icons[selected], x, y, footprint / 10.92,
      options.colorMode === 'adaptive' ? iconColors[selected] : base);
  }

  function temperature(x, y, w, h, d, withUnit = false) {
    numeral(m.temperature(m.current.temperature) + '°', x, y, w - (withUnit ? 10 : 0), h, d);
    if (withUnit) label(unit, x + w - 10, y + h * 0.54, 10, 10);
  }

  function range(x, y, w) {
    if (m.range === null) return;
    for (let i = 0; i < 17; i++) pill(x + i * w / 17, y, w / 17 - 1, 2,
      i === Math.round(m.range * 16) ? 1 : 0, base);
  }

  function precipitation(x, y, w, h, d) {
    numeral((valid(m.next.precipitationProbability) ? String(m.next.precipitationProbability) : '—') + '%', x, y, w, h, d);
  }

  function solarArc(x, y, w, h, count, dot, marker) {
    const p = m.solar?.progress ?? 0;
    const heightAt = fraction => y - h * Math.sin(Math.PI * fraction);
    for (let i = 0; i < count; i++) {
      const f = i / (count - 1);
      pixel(x + w * f - dot / 2, heightAt(f) - dot / 2, dot, m.solar && f <= p ? 1 : 0);
    }
    if (m.solar) {
      const span = marker * 10.92;
      const mx = x + w * p - span / 2;
      const my = heightAt(p) - span / 2;
      draw.rectangle(mx - 1, my - 1, span + 2, span + 2, original.background);
      // Marker commands are drawn over the arc and its clear backing.
      icons.sun.forEach((row, r) => Array.from(row).forEach((cell, c) => {
        if (cell === '1') draw.rectangle(mx + c * marker * 1.24, my + r * marker * 1.24,
          marker, marker, solar, settings.brightness, settings.roundness * marker);
      }));
    }
  }

  const faces = {
    atmos() {
      if (options.showLocation) label(city, 20, 16, 235, 9);
      label('NOW', 270, 16, 48, 8, 'right');
      rule(194, 31, physicalPixel, 102);
      temperature(20, 33, 158, 87, 9.68, true);
      icon(m.currentIcon, 219, 30, 88.06);
      const extras = [
        options.showFeelsLike && 'FEELS ' + m.tempLabel(m.current.feelsLike),
        options.showRainProbability && 'RAIN ' + m.percent(m.next.precipitationProbability),
        options.showSunrise && 'RISE ' + m.time(m.today.sunrise),
        options.showSunset && 'SET ' + m.time(m.today.sunset),
      ].filter(Boolean);
      if (options.showHighLow) {
        label(highLow, 20, 130, 174, 9);
        if (extras.length) label(extras.join('  /  '), 20, 144, 174, 8);
      } else if (extras.length) label(extras.join('  /  '), 20, 132, 174, 8);
      if (options.showCondition) light(condition, 202, 129, 119, 9, 'center');
    },
    forecast() {
      if (options.showLocation) label(city + ' / TODAY', 18, 15, 260, 9);
      temperature(18, 28, 92, 49, 5.4);
      icon(m.currentIcon, 128, 26, 47);
      if (options.showCondition) light(condition, 187, 33, 133, 9, 'right');
      if (options.showHighLow) label(highLow, 187, 49, 133, 9, 'right');
      if (options.showRainProbability) label('RAIN ' + m.percent(m.next.precipitationProbability), 185, 62, 135, 8, 'right');
      rule(18, 83, 302);
      const daily = options.forecastMode === 'daily';
      const items = daily ? m.daily : m.hours.slice(0, 6);
      const step = 302 / items.length;
      items.forEach((item, i) => {
        const x = 18 + i * step;
        label(daily ? m.weekday(item.date) : m.time(item.time), x, 89, step, 8, 'center');
        icon(m.icon(item.icon), x + (step - 24.68) / 2, 103, 24.68);
        light(daily ? m.tempLabel(item.high) + '/' + m.tempLabel(item.low) : m.tempLabel(item.temperature),
          x, 132, step, 10, 'center');
      });
    },
    thermal() {
      label('TEMPERATURE / NEXT ' + options.thermalHours + 'H', 19, 14, 256, 9);
      temperature(18, 30, 87, 42, 4.44);
      const c = m.chart;
      if (options.showExtrema && c) {
        light('PEAK ' + m.tempLabel(c.highest.temperature) + ' / ' + m.time(c.highest.time), 130, 31, 189, 10, 'right');
        label('LOW ' + m.tempLabel(c.lowest.temperature) + ' / ' + m.time(c.lowest.time), 130, 47, 189, 9, 'right');
      }
      const step = 274 / m.hours.length;
      m.hours.forEach((row, i) => {
        const x = 42 + i * step;
        const n = c ? c.steps[i] : null;
        if (n === null) label('—', x, 109, step, 8, 'center');
        else for (let j = 0; j < 10; j++) pill(x + 1.2, 127 - j * 4.9, step - 2.4, 3.8, j < n ? 1 : 0);
        if (options.showTimeLabels && i % (options.thermalHours === 12 ? 3 : 6) === 0) {
          label(m.time(row.time), x - 8, 140, 45, 8, 'left');
        }
      });
      if (options.showScale && c) [c.high, Math.round((c.high + c.low) / 2), c.low].forEach((v, i) =>
        label(v + '°', 18, 76 + i * 25, 23, 8));
    },
    'rain-radar'() {
      label('PRECIPITATION / 6H', 18, 16, 257, 9);
      precipitation(18, 34, 137, 70, 7.5);
      label('RAIN CHANCE', 19, 112, 135, 9);
      label('NEXT HOUR', 19, 129, 135, 8);
      if (options.showConditionIcon) icon(m.currentIcon, 130, 108, 23);
      if (options.showTemperature) light(m.tempLabel(m.current.temperature), 106, 134, 49, 8, 'right');
      rule(170, 29, physicalPixel, 106);
      label('100%', 184, 21, 56, 8);
      m.hours.slice(0, 6).forEach((row, i) => {
        const p = row.precipitationProbability;
        if (valid(p)) {
          const count = options.partialSegments ? p / 10 : Math.round(p / 10);
          for (let j = 0; j < 10; j++) pill(188 + i * 22, 105 - j * 6.7, 15, 5.4, Math.max(0, Math.min(1, count - j)), rain);
        } else label('—', 186 + i * 22, 96, 20, 9, 'center');
        const time = m.time(row.time);
        const compactTime = /:00/.test(time) ? time.replace(':00', '').replace(/\s+/g, '') : time;
        label(compactTime, 184 + i * 22, 116, 22, 7, 'center');
      });
      label('HOURLY RAIN %', 184, 136, 133, 8, 'center');
    },
    solstice() {
      label('SOLAR CYCLE / TODAY', 18, 13, 302, 9, 'center');
      solarArc(25, 110, 288, 66, 49, 3.6, 2.02);
      if (options.showCountdown) {
        light(m.countdown, 89, 68, 160, 20, 'center');
        label(m.solar ? 'UNTIL ' + m.solar.target : 'SOLAR TIMES UNAVAILABLE', 81, 96, 176, 8, 'center');
      }
      rule(18, 114, 302);
      if (options.showSunrise) {
        label('SUNRISE', 18, 120, 94, 8);
        light(m.time(m.today.sunrise), 18, 132, 98, 13);
      }
      if (options.showSunset) {
        label('SUNSET', 220, 120, 100, 8, 'right');
        light(m.time(m.today.sunset), 220, 132, 100, 13, 'right');
      }
      if (options.showDaylightDuration) label(m.daylight + ' DAYLIGHT', 116, 133, 105, 8, 'center');
    },
    observatory() {
      label(options.showLocation ? city + ' / WEATHER STATION' : 'WEATHER STATION', 18, 13, 302, 9);
      temperature(18, 25, 106, 62, 6.29);
      icon(m.currentIcon, 135, 32, 42.27);
      rule(191, 25, physicalPixel, 62);
      if (options.showFeelsLike) light('FEELS LIKE  ' + m.tempLabel(m.current.feelsLike), 202, 29, 117, 9);
      if (options.showHighLow) label(highLow, 202, 50, 117, 9);
      if (options.showCondition) light(condition, 202, 70, 117, 9);
      rule(18, 98, 302);
      options.metrics.forEach((key, i) => {
        const x = 18 + i * 77;
        label(metrics[key], x, 107, 72, 8);
        const compass = key === 'windSpeed' && m.compass;
        light(m.metrics[key], x, 124, compass ? 55 : 72, 13);
        if (compass) {
          const direction = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].indexOf(m.compass);
          for (let i = 0; i < 8; i++) {
            const angle = i * Math.PI / 4 - Math.PI / 2;
            pixel(x + 64 + 5 * Math.cos(angle), 128 + 5 * Math.sin(angle), 1.7, i === direction ? 1 : 0);
          }
        }
        const amount = key === 'humidity' ? m.current.humidity : key === 'cloudCover' ? m.current.cloudCover :
          key === 'precipitationProbability' ? m.next.precipitationProbability : null;
        if (valid(amount)) for (let j = 0; j < 10; j++) {
          pill(x + j * 5.5, 141, 4, 1.4, j < Math.round(amount / 10) ? 1 : 0, rain);
        }
      });
      if (options.showHighLow) range(202, 85, 92);
    },
    'atmos-mini'() {
      if (options.showLocation) label(city, 14, 12, 130, 9, 'center');
      const noFooter = !options.showHighLow && !options.showCondition;
      const iconSize = noFooter ? 57 : 51.08;
      icon(m.currentIcon, (158 - iconSize) / 2, options.showLocation ? 27 : 20, iconSize);
      temperature(19, 83, 120, noFooter ? 53 : 42, noFooter ? 5.6 : 4.68);
      if (!noFooter) label([options.showHighLow ? highLow : '', options.showCondition ? condition : '']
        .filter(Boolean).join(' / '), 10, 134, 138, 9, 'center');
    },
    sky() {
      const pure = options.pureIcon || (!options.showCondition && !options.showTemperature);
      const size = pure ? 114 : 98.63;
      icon(m.currentIcon, (158 - size) / 2, pure ? 22 : 20, size);
      if (!pure && options.showCondition) label(condition, 14, 132, 87, 9);
      if (!pure && options.showTemperature) light(m.tempLabel(m.current.temperature) + (valid(m.current.temperature) ? unit : ''),
        94, 130, 50, 12, 'right');
    },
    'rain-gauge'() {
      const p = m.next.precipitationProbability;
      if (options.gaugeMode === 'matrix') {
        gaugeLevels(p, 100).forEach((level, i) => pixel(23 + (i % 10) * 6, 19 + Math.floor(i / 10) * 6, 4.5, level, rain));
        precipitation(90, 27, 59, 46, 3.87);
        label('RAIN', 19, 102, 120, 9, 'center');
      } else {
        gaugeLevels(p, 40).forEach((level, i) => {
          const angle = -Math.PI / 2 + i * 2 * Math.PI / 40;
          pixel(79 + 56 * Math.cos(angle) - 2.5, 74.5 + 56 * Math.sin(angle) - 2.5, 5, level, rain);
        });
        precipitation(27, 49, 104, 43, 3.87);
        label('RAIN', 39, 95, 80, 9, 'center');
      }
      label('NEXT HOUR', 14, 136, 130, 8, 'center');
    },
    horizon() {
      label('DAYLIGHT', 14, 13, 130, 9, 'center');
      solarArc(18, 90, 122, 47, 31, 3, 1.7);
      rule(14, 94, 130);
      if (options.showSunrise) {
        label('RISE', 14, 102, 55, 8);
        light(m.time(m.today.sunrise), 14, 112, 61, 12);
      }
      if (options.showSunset) {
        label('SET', 89, 102, 55, 8, 'right');
        light(m.time(m.today.sunset), 83, 112, 61, 12, 'right');
      }
      if (options.showCountdown || options.showDaylightDuration) {
        const event = m.solar?.target === 'SUNSET' ? ' LEFT' : ' TO RISE';
        light(options.showCountdown ? (m.solar?.event ? m.countdown + event : 'SOLAR EVENT UNAVAILABLE') :
          m.daylight + ' DAYLIGHT', 10, 135, 138, 9, 'center');
      }
      if (options.showCountdown && options.showDaylightDuration) {
        label(m.daylight + ' DAYLIGHT', 45, 28, 68, 7, 'center');
      }
    },
  };

  faces[options.layout]();
  const footer = drawing({ ...settings, color: base }, width, height, density);
  const right = options.family === 'small' ? 144 : 320;
  if (hasStatus) footer.label(m.status.join(' / '), 9, 145, right - 36, 8, 'left', original.dim);
  footer.label(m.illustrative ? 'SAMPLE' : 'OPEN-METEO', right - 42, 149, 49, 5.8, 'right', original.secondary);
  return [...draw.commands(), ...footer.commands()];
}

module.exports = { renderWeather, gaugeLevels };
