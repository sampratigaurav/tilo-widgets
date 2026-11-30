function paintCommands(canvas, commands, width, height, density, theme) {
  const context = canvas.getContext('2d');
  context.scale(density, density);
  context.fillStyle = theme.background;
  context.fillRect(0, 0, width, height);

  for (const item of commands) {
    context.fillStyle = item.color;
    context.globalAlpha = item.type === 'rect' ? item.alpha : 1;
    if (item.type === 'rect') {
      context.beginPath();
      const radius = Math.min(item.radius, item.w / 2, item.h / 2);
      context.roundRect(item.x, item.y, item.w, item.h, radius);
      context.fill();
    } else {
      const font = item.font === 'system' ? 'system-ui, sans-serif' : 'ui-monospace, monospace';
      context.font = item.size + 'px ' + font;
      context.textAlign = item.align;
      context.textBaseline = 'top';
      const offset = item.align === 'center' ? item.w / 2 : item.align === 'right' ? item.w : 0;
      context.fillText(item.text, item.x + offset, item.y + item.size * 0.13, item.w);
    }
  }
}

module.exports = { paintCommands };
