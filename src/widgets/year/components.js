const { drawing } = require('../../rendering/drawing');
const { resolveGlyphs } = require('../../typography/glyphs');
const { original: originalTokens, editions: originalEditions } = require('./config');

const extraGlyphs = {
  '%': ['11001', '11010', '00100', '01000', '10110', '00110', '00000'],
  '.': ['0', '0', '0', '0', '0', '0', '1'],
};

function dayCells(total, columns) {
  return Array.from({ length: total }, (_, index) => ({ index, col: index % columns, row: Math.floor(index / columns) }));
}

function weekCells(total, offset) {
  return Array.from({ length: total }, (_, index) => ({ index, col: Math.floor((index + offset) / 7), row: (index + offset) % 7 }));
}

function ringCells(total, cx, cy) {
  const radii = [44, 51, 58];
  // Thin the inner ring so neighboring squares remain distinct along the diagonals.
  const sizes = [1.49, 1.74, 1.9];
  return Array.from({ length: total }, (_, index) => {
    const theta = index * 2 * Math.PI / total - Math.PI / 2;
    return { index, x: cx + radii[index % 3] * Math.cos(theta), y: cy + radii[index % 3] * Math.sin(theta), size: sizes[index % 3] };
  });
}

function particles(fraction) {
  const lower = Math.max(0, Math.min(54, Math.round(54 * fraction)));
  return { lower, upper: 54 - lower };
}

function yearDrawing(options, model, width, height, density) {
  const original = options.theme?.tokens ?? originalTokens;
  const glyphs = resolveGlyphs(options);
  const editions = options.theme?.editions ?? originalEditions;
  const d = drawing(options, width, height, density);
  const { led, rectangle, physicalPixel } = d;
  const mono = options.color;
  const accent = options.todayColor && options.todayColor.toUpperCase() !== mono.toUpperCase() ? options.todayColor :
    mono.toUpperCase() === original.white.toUpperCase() ? editions.lavender : original.white;
  const core = (x, y, w, h, bright = 1, color = mono, multiplier = 1) =>
    led(x, y, w, h, bright, options.roundness * Math.min(w, h), color, options.glow * multiplier);
  const text = (value, x, y, w, size = 9, align = 'left', color = original.secondary) =>
    d.label(String(value ?? ''), x, y, w, size, align, color);
  const light = (value, x, y, w, size = 12, align = 'left') => text(value, x, y, w, size, align, mono);
  function marker(x, y, w, h) {
    const smaller = Math.min(w, h);
    const radius = smaller * options.roundness;
    const style = options.todayMarker === 'halo' && (smaller < 3 || options.glow === 0) ? 'outline' : options.todayMarker;
    if (style === 'outline') {
      const border = Math.min(smaller * 0.34, Math.max(physicalPixel, smaller * 0.19));
      rectangle(x, y, w, h, original.white, options.brightness, radius);
      if (smaller >= 2 * physicalPixel) {
        const innerW = Math.max(physicalPixel, w - 2 * border);
        const innerH = Math.max(physicalPixel, h - 2 * border);
        rectangle(x + (w - innerW) / 2, y + (h - innerH) / 2, innerW, innerH, original.background, 1, radius / 2);
      }
    } else if (style === 'inset') {
      rectangle(x, y, w, h, original.inactive, 1, radius);
      rectangle(x + 0.22 * w, y + 0.22 * h, w * 0.56, h * 0.56, accent, options.brightness, radius / 2);
    } else {
      const glow = style === 'halo' ? Math.min(1, options.glow + 0.42) : options.glow;
      led(x, y, w, h, 1, radius, accent, glow);
    }
  }
  function day(index, x, y, w, h, multiplier) {
    if (index === model.completedDays && options.showTodayMarker) {
      marker(x, y, w, h);
      return;
    }
    const on = options.direction === 'elapsed' ? index < model.completedDays : index > model.completedDays;
    core(x, y, w, h, Number(on), mono, options.reduceDenseGridGlow ? multiplier : 1);
  }
  function grid(x, y, columns, total, size, pitchX, pitchY, offset = 0) {
    dayCells(total, columns).forEach(cell => day(cell.index + offset,
      x + cell.col * pitchX, y + cell.row * pitchY, size, size, 0.2));
  }
  function rings(x, y) {
    ringCells(model.totalDays, x, y).forEach(c => day(c.index, c.x - c.size / 2, c.y - c.size / 2, c.size, c.size, 0.1));
  }
  function numerals(value, x, y, w, h, maxDot) {
    const chars = Array.from(String(value));
    const bitmaps = chars.map(char => glyphs[char] || extraGlyphs[char]);
    const ratios = chars.map(char => char === '%' ? 0.43 : 1);
    const units = bitmaps.map((rows, i) => ((rows[0].length - 1) * 1.24 + 1) * ratios[i]);
    const total = units.reduce((a, b) => a + b, 0) + (units.length - 1) * 1.48;
    const dot = Math.min(maxDot, w / total, h / 8.44);
    let left = x + (w - total * dot) / 2;
    const top = y + (h - dot * 8.44) / 2;
    bitmaps.forEach((rows, i) => {
      const s = dot * ratios[i];
      const baseline = chars[i] === '%' ? top + 3.7 * dot : top;
      rows.forEach((row, r) => Array.from(row).forEach((cell, c) => {
        if (chars[i] !== '.' || cell === '1') core(left + c * s * 1.24, baseline + r * s * 1.24, s, s, Number(cell));
      }));
      left += (units[i] + 1.48) * dot;
    });
  }
  function segment(x, y, w, h, fill, color = mono) {
    if (options.showInactivePixels) rectangle(x, y, w, h, original.inactive, 1, h * 0.15);
    if (fill <= 0) return;
    // Draw the base and fill in that order so the inactive portion stays visible.
    const filled = Math.min(w, w * fill);
    const glow = options.glow * 0.5;
    if (glow > 0) rectangle(x - 0.4, y - 0.4, filled + 0.8, h + 0.8, color, glow * 0.24, h * 0.2);
    rectangle(x, y, filled, h, color, options.brightness, h * 0.15);
  }
  function hourglass(x, y, w, h) {
    const mid = x + w / 2;
    const counts = particles(model.fraction);
    const chamber = '#555555';
    const neckY = y + h / 2;
    const line = Math.max(physicalPixel, 0.88);
    rectangle(x, y, w, line, chamber);
    rectangle(x, y + h, w, line, chamber);
    for (let i = 0; i <= 150; i++) {
      const p = i / 150;
      const yy = y + 3 + p * (h - 6);
      const spread = (w / 2 - 2) * Math.pow(Math.abs(Math.cos(p * Math.PI)), 0.86);
      rectangle(mid - spread, yy, line, line, chamber);
      rectangle(mid + spread - line, yy, line, line, chamber);
    }
    const countsByRow = [2, 4, 5, 6, 7, 8, 10, 12];
    const step = Math.min((w - 12) / 12, 4.6);
    const stepY = Math.min((h / 2 - 9) / 8, 4.9);
    for (const [direction, count] of [[-1, counts.upper], [1, counts.lower]]) {
      let pos = 0;
      // Both banks fill upward from the bottom of their respective chamber.
      const rows = direction < 0 ? countsByRow : Array.from(countsByRow).reverse();
      for (const [r, slots] of rows.entries()) {
        const distance = (direction < 0 ? r : 7 - r) * stepY + 4.2;
        for (let c = 0; c < slots; c++) {
          const on = pos++ < count;
          if (on || options.showInactiveParticles) {
            const dotX = mid + (c - (slots - 1) / 2) * step - step * 0.40;
            const dotY = neckY + direction * distance - stepY * 0.37;
            if (on) core(dotX, dotY, step * 0.8, stepY * 0.74, 1, mono, 0.35);
            else rectangle(dotX, dotY, step * 0.8, stepY * 0.74, original.inactive, 1, 0.35);
          }
        }
      }
    }
    if (options.showCurrentParticle && options.showTodayMarker) marker(mid - 2, neckY - 2, 4, 4);
  }

  return { ...d, text, light, core, marker, day, grid, rings, numerals, segment, hourglass, accent, mono };
}

module.exports = { yearDrawing, dayCells, weekCells, ringCells, particles };
