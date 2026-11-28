const { matrix } = require('./font');
const { sizing, dotGeometry } = require('./sizing');

function drawDots(rows, size, lit, unlit) {
  const canvas = new DrawContext();
  canvas.size = new Size(size.width, size.height);
  canvas.respectScreenScale = true;
  canvas.opaque = false;

  const { step, diameter, x, y } = dotGeometry(rows[0].length, rows.length, size);
  rows.forEach((row, rowIndex) => {
    Array.from(row).forEach((cell, column) => {
      canvas.setFillColor(cell === '1' ? lit : unlit);
      canvas.fillEllipse(new Rect(x + column * step, y + rowIndex * step, diameter, diameter));
    });
  });

  return canvas.getImage();
}

function label(widget, text, color, size) {
  const element = widget.addText(text);
  element.font = Font.semiboldSystemFont(size);
  element.textColor = color;
  element.lineLimit = 1;
  element.centerAlignText();
}

function render(model, family, theme) {
  const size = sizing(family);
  const { padding } = size;
  const foreground = new Color(theme.foreground);
  const track = new Color(theme.track);
  const widget = new ListWidget();
  widget.backgroundColor = new Color(theme.surface);
  widget.setPadding(padding, padding, padding, padding);
  widget.refreshAfterDate = model.refresh;

  widget.addSpacer();
  label(widget, model.label, foreground, 10);
  widget.addSpacer(7);
  widget.addImage(drawDots(matrix(model.value), size, new Color(theme.value), track)).centerAlignImage();
  widget.addSpacer(7);
  if (Number.isFinite(model.progress)) {
    const cells = 20;
    const completed = Math.floor(model.progress * cells);
    const row = '1'.repeat(completed) + '0'.repeat(cells - completed);
    const strip = { width: size.width, height: 6 };
    widget.addImage(drawDots([row], strip, new Color(theme.fill), track)).centerAlignImage();
    widget.addSpacer(5);
  }
  label(widget, model.detail, foreground, 9);
  widget.addSpacer();

  return widget;
}

module.exports = { render };
