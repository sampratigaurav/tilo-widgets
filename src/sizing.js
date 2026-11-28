const sizes = {
  small: { width: 116, height: 36, padding: 12 },
  medium: { width: 234, height: 52, padding: 16 },
  large: { width: 234, height: 74, padding: 18 },
};

function sizing(family) {
  return Object.prototype.hasOwnProperty.call(sizes, family) ? sizes[family] : sizes.small;
}

function dotGeometry(columns, rows, { width, height }) {
  const step = Math.min(width / columns, height / rows);
  const diameter = step * 0.72;
  return {
    step,
    diameter,
    x: (width - ((columns - 1) * step + diameter)) / 2,
    y: (height - ((rows - 1) * step + diameter)) / 2,
  };
}

module.exports = { sizes, sizing, dotGeometry };
