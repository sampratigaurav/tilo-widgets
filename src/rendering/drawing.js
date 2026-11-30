const { original } = require('../themes/original');
const { hex } = require('../themes/contract');
const { readOnly } = require('./overrides');
const { reference } = require('./frames');

function drawing(options, width, height, density, theme = options.theme?.tokens ?? original) {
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

  function emitLED(x, y, w, h, intensity, radius, color, glow) {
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

  const override = options.theme?.components.led;
  const optionView = override ? readOnly(options) : null;
  function led(x, y, w, h, intensity, radius = options.roundness * Math.min(w, h), color = options.color, glow = options.glow) {
    if (!override) { emitLED(x,y,w,h,intensity,radius,color,glow); return; }
    let visual;
    let calls = 0;
    const emitDefault = (patch = {}) => {
      if (++calls !== 1) throw new TypeError('LED emitDefault must be called exactly once');
      if (!patch || typeof patch !== 'object' || Array.isArray(patch) || ![Object.prototype,null].includes(Object.getPrototypeOf(patch)) ||
          Reflect.ownKeys(patch).some(key => !['color','glow','radius'].includes(key))) {
        throw new TypeError('Invalid LED visual patch');
      }
      const {color:ink=color,glow:strength=glow,radius:corner=radius} = patch;
      if (!hex(ink) || !Number.isFinite(strength) || strength < 0 || strength > 1 ||
          !Number.isFinite(corner) || corner < 0 || ('radius' in patch && corner > Math.min(w,h)/2)) {
        throw new TypeError('Invalid LED visual patch');
      }
      visual = [corner,ink,strength];
    };
    override(Object.freeze({x,y,w,h,intensity,radius,color,glow,options:optionView,tokens:theme,emitDefault}));
    if (calls !== 1 || !visual) throw new TypeError('LED emitDefault must be called exactly once with a valid patch');
    emitLED(x,y,w,h,intensity,...visual);
  }

  function label(text, x, y, w, size = 8, align = 'left', color = theme.secondary, fontStyle) {
    if (!text) return;
    const font = Math.min(size, w / (text.length * 0.63));
    overlays.push({
      type: 'text', text, x: originX + x * scale, y: originY + y * scale,
      w: w * scale, h: font * 1.45 * scale, size: font * scale, align, color, font: fontStyle ?? (options.theme?.id === 'original' ? undefined : options.theme?.typography.labelFont),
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
