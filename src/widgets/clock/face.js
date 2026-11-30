const { renderFace } = require('../../rendering/overrides');
const { resolveGlyphs } = require('../../typography/glyphs');
const { original: originalTokens } = require('./config');
const { drawing } = require('../../rendering/drawing');

function matrixWidth(text, tokens = originalTokens) {
  const pitch = 1 + tokens.gap;
  return Array.from(text).reduce((width, char, index) => {
    const gap = index === 0 ? 0 : char === ':' || text[index - 1] === ':' ? 1.12 : 1.48;
    return width + gap + (char === ':' ? 1 : 4 * pitch + 1);
  }, 0);
}

function drawFace(options, model, width, height, density = 2) {
  return renderFace('clock', options, model, width, height, density,
    () => renderDefault(options, model, width, height, density));
}

function renderDefault(options, model, width, height, density = 2) {
  const original = options.theme?.tokens ?? originalTokens;
  const glyphs = resolveGlyphs(options);
  const { led, label, rule, commands, physicalPixel, refWidth } = drawing(options, width, height, density);

  function matrix(text, x, y, w, h, preferred, brightness = 1, align = 'center') {
    if (!text) return;
    const pitchRatio = 1 + original.gap;
    const units = matrixWidth(text, original);
    const size = Math.min(preferred, w / units, h / (6 * pitchRatio + 1));
    const pitch = pitchRatio * size;
    let left = x + (align === 'center' ? (w - units * size) / 2 : 0);
    const top = y + (h - (6 * pitch + size)) / 2;
    Array.from(text).forEach((char, index) => {
      if (index) left += size * (char === ':' || text[index - 1] === ':' ? 1.12 : 1.48);
      if (char === ':') {
        for (const row of [2, 4]) led(left, top + row * pitch, size, size, brightness);
        left += size;
      } else {
        glyphs[char].forEach((row, r) => Array.from(row).forEach((pixel, c) => {
          led(left + c * pitch, top + r * pitch, size, size, pixel === '1' ? brightness : 0);
        }));
        left += 4 * pitch + size;
      }
    });
  }

  const { primary: t, secondary: s } = model;
  const time = value => value.hour + ':' + value.minutes;
  const zone = value => value.fallback ? 'LOCAL* / FALLBACK' : value.zone;
  const hasFooter = options.showDate || options.showTimezone;
  function footer(value, x, y, w, centered = false) {
    const date = options.showDate ? value.date : '';
    const timezone = options.showTimezone ? zone(value) : '';
    if (date && timezone && !centered) {
      label(date, x, y, w / 2);
      label(timezone, x + w / 2, y, w / 2, 8, 'right');
    } else {
      label([date, timezone].filter(Boolean).join('  /  '), x, y, w, 8, centered ? 'center' : 'left');
    }
  }

  function ring(cx, cy, radius, size) {
    if (!options.showRing) return;
    ringLevels(t.minute, options.orbitMode, original.segments).forEach((brightness, index) => {
      const angle = -Math.PI / 2 + index * Math.PI / (original.segments / 2);
      led(cx + Math.cos(angle) * radius - size / 2, cy + Math.sin(angle) * radius - size / 2,
        size, size, brightness);
    });
  }

  const renderLayout = {
    signature() {
      const start = (338 - matrixWidth(time(t), original) * Math.min(hasFooter ? 9.27 : 9.68,
        302 / matrixWidth(time(t), original))) / 2;
      matrix(t.period, start, 20, 50, 20, 2.26, 1, 'left');
      matrix(time(t), 18, t.period ? 44 : 24, 302, hasFooter ? 78 : (t.period ? 90 : 110), hasFooter ? 9.27 : 9.68);
      if (hasFooter) {
        rule(18, 128, 302);
        footer(t, 18, 135, 302);
      }
    },
    orbit() {
      const showSide = options.showRing || options.showCenterValue;
      const w = showSide ? 184 : 302;
      label([t.period, options.showTimezone ? zone(t) : ''].filter(Boolean).join(' / '), 18, 25, w, 9);
      matrix(time(t), 18, 48, w, 59, 5.97);
      if (options.showDate) label(t.date, 18, 119, w);
      if (showSide) rule(213, 23, physicalPixel, 110);
      ring(271, 79, 43, 3.6);
      if (options.showCenterValue) {
        label(t.minutes, 230, 59, 82, 28, 'center', original.white);
        label('MIN', 230, 94, 82, 7, 'center');
      }
    },
    timeline() {
      footer(t, 20, 13, t.period ? 253 : 298);
      label(t.period, 280, 13, 37, 8, 'right');
      matrix(time(t), 18, 30, 302, 80, 8.47);
      const left = 20.5;
      const markWidth = Math.min(3.6, 216 / original.segments);
      const step = (297 - markWidth) / (original.segments - 1);
      const elapsed = Math.floor(t.minute * original.segments / 60);
      for (let index = 0; index < original.segments; index++) {
        const h = index % Math.max(1, Math.round(original.segments / 12)) === 0 ? 13 : 8;
        led(left + index * step, 130 - h, markWidth, h, index < elapsed ? 1 : 0, 0);
      }
      for (const mark of [0, 15, 30, 45, 60]) {
        const x = left + 297 * mark / 60;
        label(String(mark).padStart(2, '0'), x - 7, 138, 14, 7, 'center');
      }
    },
    dual() {
      const panels = [
        [t, 18, 1, 'left', options.primaryCity],
        [s, 175, options.secondaryBrightness, 'right', options.secondaryCity],
      ];
      for (const [value, x, brightness, align, city] of panels) {
        if (options.showCityNames) label((city || value.city).toUpperCase(), x, 15, 145, 10, align);
        const meta = [value.period, options.showTimezone ? [zone(value), options.showOffsets ? value.offsetText : ''].filter(Boolean).join(' / ') : ''];
        label(meta.filter(Boolean).join(' / '), x, 33, 145, 8.5, align);
        matrix(time(value), x, 53, 145, 45, 4.35, brightness);
        if (options.showDate) label(value.date, x, 106, 145, 9, align);
      }
      rule(169, 18, physicalPixel, 110);
      if (options.showTimeDifference) label('TIME DIFFERENCE / ' + model.difference, 15, 134, 308, 9, 'center');
    },
    stack() {
      const h = hasFooter ? 53 : 63;
      const top = hasFooter ? 13 : 12;
      const dot = hasFooter ? 6.2 : 7.42;
      matrix(t.hour, 22, top, 110, h, dot);
      matrix(t.minutes, 22, top + h + 4.38, 110, h, dot);
      label(t.period, 126, top, 19, 7, 'right');
      if (hasFooter) footer(t, 14, 136, 130, true);
    },
    compact() {
      matrix(t.period, 14, 27, 45, 16, 1.77, 1, 'left');
      const y = hasFooter ? 53 : (t.period ? 65 : 53);
      matrix(time(t), 14, y, 130, 52, 4.03);
      if (hasFooter) {
        rule(14, 115, 130);
        footer(t, 14, 128, 130, true);
      }
    },
    'orbit-mini'() {
      ring(79, 79, 62, 4);
      label(t.period, 49, 44, 60, 8, 'center');
      matrix(time(t), 24, 57, 110, 37, 3.55);
      if (options.showCenterValue) label(t.minutes + ' / 60 MIN', 35, 99, 88, 8, 'center');
      if (hasFooter) footer(t, 37, 112, 84, true);
    },
    modular() {
      const dot = hasFooter ? 4.5 : 5.08;
      const h = hasFooter ? 40 : 46;
      matrix(t.hour, 36, 16, 92, h, dot);
      matrix(t.minutes, 36, 86, 92, h, dot, options.secondaryBrightness);
      if (options.showModuleLabels) {
        label('HRS', 14, 19, 26);
        label('MIN', 14, 91, 26);
      }
      label(t.period, 127, 19, 17, 8, 'right');
      rule(14, 77, 130);
      if (hasFooter) footer(t, 14, 136, 130, true);
    },
  };

  renderLayout[options.layout]();
  if (t.fallback || (s && s.fallback)) {
    if (!options.showTimezone) label('TZ FALLBACK', 14, 145, refWidth - 28, 7, 'right');
  }
  return commands();
}

function ringLevels(minute, mode, segments = originalTokens.segments) {
  const position = Math.floor(minute * segments / 60);
  return Array.from({ length: segments }, (_, index) => {
    if (mode === 'position') return index === position ? 1 : 0;
    if (mode === 'trail') return Math.max(0, 1 - ((position - index + segments) % segments) / (segments / 5));
    return index < position ? 1 : 0;
  });
}

module.exports = { drawFace, matrixWidth, ringLevels };
