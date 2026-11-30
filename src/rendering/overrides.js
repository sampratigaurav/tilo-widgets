const { hex } = require('../themes/contract');
const { reference } = require('./frames');

// Snapshot only when an override is active. Functions are trusted static code and remain callable.
function readOnly(value, seen = new WeakMap()) {
  if (!value || typeof value !== 'object') return value;
  if (seen.has(value)) return seen.get(value);
  if (value instanceof Date) {
    const date = new Date(value.getTime());
    return new Proxy(date, {
      set: () => false,
      defineProperty: () => false,
      deleteProperty: () => false,
      get(target,key) {
        const item = Reflect.get(target,key);
        if (typeof item !== 'function') return item;
        if (typeof key === 'string' && key.startsWith('set')) {
          return () => { throw new TypeError('Read-only date'); };
        }
        return item.bind(target);
      },
    });
  }
  const copy = Array.isArray(value) ? [] : Object.create(null);
  seen.set(value,copy);
  for (const key of Object.keys(value)) copy[key] = readOnly(value[key],seen);
  return Object.freeze(copy);
}

function validCommand(command) {
  if (!command || !['rect','text'].includes(command.type) || !hex(command.color) ||
      ![command.x,command.y,command.w,command.h].every(Number.isFinite) || command.w <= 0 || command.h <= 0) return false;
  if (command.type === 'rect') return Number.isFinite(command.alpha) && command.alpha >= 0 && command.alpha <= 1 &&
    Number.isFinite(command.radius) && command.radius >= 0 &&
    (command.shape === undefined || ['diamond', 'ring'].includes(command.shape));
  return typeof command.text === 'string' && Number.isFinite(command.size) && command.size > 0 &&
    ['left','center','right'].includes(command.align) && [undefined,'mono','system'].includes(command.font);
}

function renderFace(category, options, model, width, height, density, renderDefault) {
  const override = options.theme?.layouts[category]?.[options.layout];
  if (!override) return renderDefault();
  const [logicalWidth,logicalHeight] = options.referenceSize ?? reference[options.family];
  const frame = Object.freeze({width:logicalWidth,height:logicalHeight,outputWidth:width,outputHeight:height,density});
  const commands = override(Object.freeze({options:readOnly(options),model:readOnly(model),frame,renderDefault}));
  if (!Array.isArray(commands) || !Array.from(commands).every(validCommand)) throw new TypeError('Invalid layout override commands');
  return commands;
}
module.exports = {renderFace, readOnly};
