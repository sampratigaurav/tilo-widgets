const { renderFace } = require('../../rendering/overrides');
const { drawing } = require('../../rendering/drawing');
const { resolveGlyphs } = require('../../typography/glyphs');
const { original: originalTokens } = require('./config');
const { icons } = require('./icons');
const { segmentFraction, ringActiveCount, matrixCells, needlePoint, batteryColors } = require('./model');

const outlines = { instrument: '#555555', battery: '#777777' };
const dash = ['000', '000', '000', '111', '000', '000', '000'];

function renderBattery(o, m, width, height, density = 2) {
  return renderFace('battery', o, m, width, height, density,
    () => renderDefault(o, m, width, height, density));
}

function renderDefault(o, m, width, height, density = 2) {
  const original = o.theme?.tokens ?? originalTokens;
  const glyphs = resolveGlyphs(o);
  const stateColors = batteryColors(o);
  const reserved = !m.available || o.showLastUpdated;
  const d = drawing({ ...o, color: m.color }, width, reserved ? height * 0.89 : height, density);
  const { rectangle, led, rule, physicalPixel } = d;
  const pure = o.pureDisplay && m.available;
  const head = o.showHeader && !pure;
  const foot = o.showFooter && !pure;
  const pct = m.available ? m.value + '%' : '--%';
  const ink = o.colorMode === 'custom' ? m.color : original.white;
  const pulse = (x, y, w, h, level, color = m.color, multiplier = 1) =>
    led(x, y, w, h, level, Math.min(w, h) * o.roundness, color, o.glow * (o.reduceDenseGridGlow ? multiplier : 1));
  const label = (value, x, y, w, size = 9, align = 'left', color = original.secondary) =>
    d.label(value, x, y, w, size, align, color);
  const light = (value, x, y, w, size = 10, align = 'left', color = ink) => label(value, x, y, w, size, align, color);
  const status = (x, y, w, align = 'left') => {
    if (o.showStatus && m.available && !pure) label(m.status, x, y, w, 9, align,
      o.colorMode === 'monochrome' ? original.white : m.color.toUpperCase() === original.white.toUpperCase() ? original.secondary : m.color);
  };
  const availableLabel = (text, x, y, w, size, align) => {
    if (m.available) label(text, x, y, w, size, align);
  };

  function number(x, y, w, h, preferred, color = m.color, size = 20) {
    if (!o.showPercentage) return;
    const digits = m.available ? String(m.value) : '--';
    const bitmaps = Array.from(digits, char => glyphs[char] || dash);
    const widths = bitmaps.map(rows => (rows[0].length - 1) * 1.24 + 1);
    const units = widths.reduce((a, b) => a + b, 0) + (widths.length - 1) * 1.48;
    const sign = Math.min(size, w * 0.22);
    const dot = Math.min(preferred, (w - sign - 3) / units, h / 8.44);
    const top = y + (h - 8.44 * dot) / 2;
    let px = x + (w - units * dot - sign - 3) / 2;
    bitmaps.forEach((rows, i) => {
      rows.forEach((row, r) => Array.from(row).forEach((on, c) =>
        pulse(px + c * 1.24 * dot, top + r * 1.24 * dot, dot, dot, Number(on), color)));
      px += (widths[i] + 1.48) * dot;
    });
    light('%', px + 3 - dot * 1.48, top + 4.4 * dot, sign, sign, 'center', color);
  }

  function icon(key, x, y, span) {
    const dot = span / 10.92;
    (icons[key] || icons.unavailable).forEach((row, r) => Array.from(row).forEach((on, c) =>
      pulse(x + c * dot * 1.24, y + r * dot * 1.24, dot, dot, Number(on))));
  }

  function meter(x, y, w, h, fill, vertical = false, color = m.color, glow = 0.45) {
    if (o.showInactivePixels) rectangle(x, y, w, h, original.inactive, 1, o.roundness * Math.min(w, h));
    if (fill <= 0) return;
    const ww = vertical ? w : w * fill;
    const hh = vertical ? h * fill : h;
    const yy = y + h - hh;
    // Overlay shapes preserve fractional widths without replacing the inactive remainder.
    const opacity = o.glow * (o.reduceDenseGridGlow ? glow : 1);
    if (opacity > 0) rectangle(x - 0.35, yy - 0.35, ww + 0.7, hh + 0.7, color, opacity * 0.28, 0.8);
    rectangle(x, yy, ww, hh, color, o.brightness, o.roundness * Math.min(w, h));
  }
  const fraction = (count, i) => segmentFraction(m.value, count, i, o.partialSegments);

  function shell(x, y, w, h, radius) {
    rectangle(x, y, w, h, outlines.battery, 1, radius);
    rectangle(x + 1.35, y + 1.35, w - 2.7, h - 2.7, original.background, 1, radius - 1.1);
  }
  function battery(x, y, w, h, vertical) {
    shell(x, y, w, h, vertical ? 8 : 6);
    if (vertical) {
      rectangle(x + (w - 22) / 2, y - 7, 22, 5, outlines.battery, 1, 1.5);
      for (let i = 0; i < 10; i++) meter(x + 7, y + h - 8 - 6.9 - i * 8.9, w - 14, 6.9, fraction(10, i), true);
    } else {
      rectangle(x + w + 3, y + (h - 26) / 2, 5, 26, outlines.battery, 1, 2);
      for (let i = 0; i < 10; i++) meter(x + 7 + i * 6.8, y + 7, 5.2, 52, fraction(10, i));
    }
  }

  function cells(cols, x, y, dx, dy, dot) {
    matrixCells(cols, o.fillDirection).forEach(({ x: c, y: r }, i) =>
      pulse(x + c * dx, y + r * dy, dot, dot, Number(m.available && i < m.value), m.color, 0.30));
  }
  function rings(cx, cy, outer, inner) {
    for (const [count, radius, dot] of [[60, outer, 4], [40, inner, 3]]) {
      const active = ringActiveCount(m.value, count);
      for (let i = 0; i < count; i++) {
        const angle = i * 2 * Math.PI / count - Math.PI / 2;
        pulse(cx + radius * Math.cos(angle) - dot / 2, cy + radius * Math.sin(angle) - dot / 2,
          dot, dot, Number(i < active), m.color, 0.25);
      }
    }
  }

  const targetText = m.target === null ? '' : m.targetDifference > 0 ? m.targetDifference + ' PT TO ' + m.target + '%' :
    m.target + '% TARGET REACHED';
  function target(x, y, w) {
    if (m.target === null) return;
    const point = x + w * m.target / 100;
    rectangle(point - physicalPixel / 2, y, physicalPixel, 5, original.white);
  }
  const chosenIcon = !m.available ? 'unavailable' : o.adaptiveStateIcons ? m.icon : o.icon;
  const condition = m.critical ? 'CRITICAL LEVEL' : m.low ? 'LOW BATTERY' : 'NORMAL RANGE';
  const instrumentStatus = m.semanticState === 'unknown' ? m.status :
    ['charging', 'full'].includes(m.semanticState) ? m.status : condition;

  const layouts = {
    power() {
      if (head) { label('POWER / ' + m.deviceLabel, 20, 14, 190); status(188, 14, 130, 'right'); }
      number(18, 36, 163, 86, 9.35, m.color, 26);
      rule(199, 35, physicalPixel, 105);
      battery(226, 48, 81, 66, false);
      target(233, 40, 66);
      if (foot) {
        if (o.showDepletedPercentage && m.available) label(m.depleted + '% DEPLETED', 20, 133, 173);
        label(targetText || 'CHARGE LEVEL', 203, 132, 117, 9, 'center');
      }
    },
    reactor() {
      if (head) label('ENERGY CORE / 01', 20, 13, 179);
      rings(80, 85, 56, 44);
      icon(m.available ? 'lightning' : 'unavailable', 60.6, 65.6, 38.8);
      rule(153, 32, physicalPixel, 110);
      number(169, 35, 146, 71, 7.58, m.color, 22);
      if (foot) {
        availableLabel('ENERGY AVAILABLE', 175, 110, 140);
        status(175, 132, 140);
      }
    },
    cell() {
      if (head) {
        label('100-CELL ENERGY MATRIX', 19, 13, 205);
        if (o.showPercentage) light(pct, 239, 13, 79, 11, 'right');
      }
      cells(20, 19.5, pure ? 37 : 35, 15.1, pure ? 18 : 17.1, pure ? 13 : 12.18);
      if (foot) {
        rule(20, 123, 298);
        if (m.available && o.showActiveCount) light(m.value + ' ACTIVE CELLS', 20, 133, 144, 9);
        if (m.available && o.showInactiveCount) label(m.depleted + ' INACTIVE', 174, 133, 144, 9, 'right');
        status(131, 144, 187, 'right');
      }
    },
    voltage() {
      if (head) {
        label('SYSTEM / POWER MONITOR', 20, 14, 220);
        if (o.showPercentage) light(pct, 245, 13, 73, 11, 'right');
      }
      for (let i = 0; i < 40; i++) {
        const color = o.colorMode === 'instrument' ? stateColors[i * 2.5 < o.thresholds.critical ? 'critical' : i * 2.5 < o.thresholds.low ? 'low' : 'normal'] : m.color;
        meter(20 + i * 7.5, 41, 5.5, 60, fraction(40, i), false, color);
      }
      if (m.available) {
        const tick = 20 + 298 * m.displayFraction;
        rectangle(tick - physicalPixel, 33, 2 * physicalPixel, 5, original.white);
      }
      target(20, 28, 298);
      if (o.showScale) for (const p of [0, 25, 50, 75, 100]) {
        const mark = 20 + 298 * p / 100;
        label(p + '%', mark - 9, 114, 22, 8, 'center');
        rectangle(mark, 103, physicalPixel, 4, outlines.instrument);
      }
      if (foot) {
        label(targetText || 'BATTERY LEVEL', 20, 134, 166);
        if (o.showCondition && o.showStatus) availableLabel(instrumentStatus, 170, 134, 148, 9, 'right');
      }
    },
    dynamo() {
      if (head) {
        label('DYNAMO / ENERGY TRANSFER', 20, 14, 237);
        pulse(313, 14, 6, 6, 1);
      }
      icon(chosenIcon, 23, 35, 91.59);
      rule(134, 33, physicalPixel, 109);
      status(152, 41, 166);
      number(148, 56, 110, 54, 5.65, ink, 18);
      if (foot) {
        if (o.showPointsToFull && m.available) label(m.depleted + ' PT TO FULL', 232, 107, 86, 8, 'right');
        if (m.target !== null) label(targetText, 152, 119, 166, 8, 'right');
      }
      for (let i = 0; i < 25; i++) meter(151 + i * 6.7, 134, 5.5, 9, fraction(25, i));
      target(151, 128, 166);
    },
    reserve() {
      if (head) label('ENERGY RESERVE / ' + m.deviceLabel, 20, 14, 260);
      for (let i = 0; i < 51; i++) {
        const point = needlePoint(89, 107, 64, i * 2);
        pulse(point.x - 1.39, point.y - 1.39, 2.78, 2.78, Number(m.available && i * 2 <= m.value && m.value > 0),
          m.color, 0.15);
      }
      if (o.showNeedle && m.available) {
        const end = needlePoint(89, 107, 53, m.value);
        for (let i = 0; i <= 65; i++) {
          rectangle(88 + (end.x - 89) * i / 65, 106 + (end.y - 107) * i / 65, 2, 2, ink, 1, 0.8);
        }
        rectangle(85, 103, 8, 8, ink, 1, 4);
      }
      if (o.showScale) { label('0', 24, 116, 20, 7); label('100', 137, 116, 29, 7); }
      rule(168, 35, physicalPixel, 105);
      if (o.showPercentage) light(pct, 184, 45, 133, 42);
      if (foot) {
        label('CHARGE LEVEL', 25, 134, 129, 8, 'center');
        availableLabel('ENERGY REMAINING', 186, 104, 132);
        if (o.showCondition && o.showStatus) availableLabel(m.semanticState === 'normal' ? 'STATUS / NORMAL' : instrumentStatus, 186, 132, 132, 8);
      }
    },
    'power-mini'() {
      if (head) label('BATTERY / ' + m.deviceLabel, 14, 14, 130);
      number(14, 32, 130, 73, 7.5, m.color, 20);
      for (let i = 0; i < 20; i++) meter(14 + i * 6.5, 116, 5.2, 8, fraction(20, i));
      if (foot) status(13, 135, 132, 'center');
    },
    core() {
      rings(79, 79, pure ? 63 : 59, pure ? 51 : 49);
      if (head) label('ENERGY', 45, 43, 68, 8, 'center');
      if (!m.available) icon('unavailable', 61, 60, 36);
      else if (!pure && o.centerMetric === 'lightning') icon('lightning', 59, 58, 40);
      else if (!pure && o.centerMetric === 'percentage' && o.showPercentage) light(pct, 38, 62, 82, 31, 'center');
      if (foot) {
        if (o.showStatus) status(33, 100, 92, 'center');
        else availableLabel('AVAILABLE', 43, 100, 72, 8, 'center');
      }
    },
    'cell-mini'() {
      if (head) {
        label('ENERGY CELLS', 14, 12, 87);
        if (o.showPercentage) light(pct, 103, 12, 41, 10, 'right');
      }
      cells(10, pure ? 14 : 21, pure ? 14 : 29, pure ? 13.3 : 12, pure ? 13.3 : 10.6, pure ? 10.2 : 8.55);
      if (foot) availableLabel('100-PIXEL DISPLAY', 13, 138, 132, 8, 'center');
    },
    cartridge() {
      battery(49, pure ? 32 : 23, 60, 103, true);
      if (foot && o.showPercentage) light(pct, 26, 133, 106, 13, 'center');
    },
    bolt() {
      icon(chosenIcon, pure ? 17 : 28.4, pure ? 17 : 15, pure ? 124 : 101.27);
      if (foot) {
        status(14, 133, 85);
        if (o.showPercentage) light(pct, 95, 129, 49, 14, 'right');
      }
    },
    stack() {
      if (head) label('ENERGY / STACK', 14, 14, 130);
      for (let i = 0; i < 10; i++) {
        const w = 130 - i * 5;
        meter((158 - w) / 2, 119 - i * (pure ? 10 : 9.5), w, pure ? 8.1 : 7.3, fraction(10, i), true, m.color, 0.35);
      }
      if (foot && m.available) {
        if (o.showPercentage) light(pct, 14, 138, 56, 10);
        label('AVAILABLE', 73, 139, 71, 8, 'right');
      }
    },
  };
  layouts[o.layout]();

  if (reserved) {
    const footer = drawing(o, width, height, density);
    const w = o.family === 'small' ? 130 : 302;
    if (!m.available) footer.label('DATA UNAVAILABLE', 14, 143, w, 8, 'center', original.dim);
    else {
      const time = new Date(m.sampledAt);
      const value = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(time);
      footer.label('SAMPLED ' + value, 14, 143, w, 8, 'center');
    }
    return [...d.commands(), ...footer.commands()];
  }
  return d.commands();
}
module.exports = { renderBattery };
