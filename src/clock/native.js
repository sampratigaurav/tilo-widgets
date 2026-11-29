const { configure, original, reference } = require('./config');
const { clockModel } = require('./time');
const { drawFace } = require('./face');

// Scriptable exposes screen size, while WidgetKit owns the final widget frame.
const phoneFrames = {
  '320x568': [141, 292],
  '375x667': [148, 321],
  '414x736': [159, 348],
  '375x812': [155, 329],
  '414x896': [169, 360],
  '360x780': [155, 329],
  '390x844': [158, 338],
  '393x852': [158, 338],
  '402x874': [162, 346],
  '428x926': [170, 364],
  '430x932': [170, 364],
  '440x956': [174, 372],
};

function deviceSize(screen, family) {
  const [short, long] = [screen.width, screen.height].sort((a, b) => a - b);
  const known = phoneFrames[short + 'x' + long];
  if (!known) {
    const [w, h] = reference[family];
    const scale = Math.min(0.89, short / (w + 32));
    return [Math.floor(w * scale), Math.floor(h * scale)];
  }
  return [known[family === 'small' ? 0 : 1], known[0]];
}

function imageFor(face, w, h) {
  const canvas = new DrawContext();
  canvas.size = new Size(w, h);
  canvas.respectScreenScale = true;
  canvas.opaque = true;
  canvas.setFillColor(new Color(original.background));
  canvas.fillRect(new Rect(0, 0, w, h));
  for (const item of face) {
    const rect = new Rect(item.x, item.y, item.w, item.h);
    if (item.type === 'text') {
      canvas.setFont(item.font === 'system' ? Font.systemFont(item.size) : Font.regularMonospacedSystemFont(item.size));
      canvas.setTextColor(new Color(item.color));
      if (item.align === 'right') canvas.setTextAlignedRight();
      else if (item.align === 'center') canvas.setTextAlignedCenter();
      else canvas.setTextAlignedLeft();
      canvas.drawTextInRect(item.text, rect);
    } else {
      canvas.setFillColor(new Color(item.color, item.alpha));
      if (item.radius) {
        const radius = Math.min(item.radius, item.w / 2, item.h / 2);
        const path = new Path();
        path.addRoundedRect(rect, radius, radius);
        canvas.addPath(path);
        canvas.fillPath();
      } else {
        canvas.fillRect(rect);
      }
    }
  }
  return canvas.getImage();
}

async function run() {
  const widget = new ListWidget();
  widget.backgroundColor = new Color(original.background);
  const family = config.widgetFamily;
  if (config.runsInWidget && family !== 'small' && family !== 'medium') {
    const text = widget.addText('Tilo Clock · Small or Medium');
    text.textColor = new Color(original.white);
  } else {
    const options = configure(args.widgetParameter, family);
    const model = clockModel(new Date(), options);
    const [w, h] = deviceSize(Device.screenSize(), options.family);
    widget.setPadding(0, 0, 0, 0);
    widget.refreshAfterDate = model.refresh;
    widget.addSpacer();
    const image = widget.addImage(imageFor(drawFace(options, model, w, h, Device.screenScale()), w, h));
    image.imageSize = new Size(w, h);
    image.applyFittingContentMode();
    image.centerAlignImage();
    widget.addSpacer();
    if (config.runsInApp) {
      if (options.family === 'medium') await widget.presentMedium();
      else await widget.presentSmall();
    }
  }
  if (config.runsInWidget) Script.setWidget(widget);
  Script.complete();
}

module.exports = { run, deviceSize, imageFor };
