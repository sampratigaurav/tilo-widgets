const { original } = require('../themes/original');
const { reference } = require('./frames');

function drawing(options, width, height, density, theme = original) {
  const [refWidth, refHeight] = options.referenceSize || reference[options.family];
  const scale = Math.min(width / refWidth, height / refHeight);
  const originX = (width - refWidth * scale) / 2;
  const originY = (height - refHeight * scale) / 2;
  const halos = [];
  const cores = [];
  const inactive = [];
  const overlays = [];
  const snap = value => Math.round(value * density) / density;
  const physicalPixel = 1 / (density * scale);

  function shape(layer, x, y, w, h, color, alpha = 1, radius = 0) {
    const left = snap(originX + x * scale);
    const top = snap(originY + y * scale);
    layer.push({
      type: 'rect', x: left, y: top,
      w: Math.max(1 / density, snap(originX + (x + w) * scale) - left),
      h: Math.max(1 / density, snap(originY + (y + h) * scale) - top),
      color, alpha, radius: radius * scale,
    });
  }

  function led(x, y, w, h, intensity, radius = options.roundness * Math.min(w, h), color = options.color, glow = options.glow) {
    if (intensity === 0) {
      if (options.showInactivePixels) shape(inactive, x, y, w, h, theme.inactive, 1, radius);
      return;
    }
    const brightness = intensity * options.brightness;
    if (glow > 0) {
      for (const [expansion, opacity] of [[0.32, 0.08], [0.19, 0.15], [0.08, 0.26]]) {
        const spread = Math.min(w, h) * expansion;
        shape(halos, x - spread, y - spread, w + 2 * spread, h + 2 * spread,
          color, glow * brightness * opacity, radius + spread);
      }
    }
    shape(cores, x, y, w, h, color, brightness, radius);
  }

  function label(text, x, y, w, size = 8, align = 'left', color = theme.secondary, fontStyle) {
    if (!text) return;
    const font = Math.min(size, w / (text.length * 0.63));
    overlays.push({
      type: 'text', text, x: originX + x * scale, y: originY + y * scale,
      w: w * scale, h: font * 1.45 * scale, size: font * scale, align, color, font: fontStyle,
    });
  }

  function rule(x, y, w, h = physicalPixel) {
    shape(overlays, x, y, w, h, theme.divider);
  }

  const commands = () => [...inactive, ...halos, ...cores, ...overlays];
  const rectangle = (...args) => shape(overlays, ...args);
  return { led, label, rule, rectangle, commands, physicalPixel, refWidth };
}

module.exports = { drawing };
