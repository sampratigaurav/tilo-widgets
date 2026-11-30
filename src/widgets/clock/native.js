const { configure, original } = require('./config');
const { clockModel } = require('./time');
const { drawFace } = require('./face');

const { deviceSize, imageFor } = require('../../platform/scriptable/image');

async function run() {
  const widget = new ListWidget();
  widget.backgroundColor = new Color(original.background);
  const family = config.widgetFamily;
  if (config.runsInWidget && family !== 'small' && family !== 'medium') {
    const text = widget.addText('Tilo Clock · Small or Medium');
    text.textColor = new Color(original.white);
  } else {
    const options = configure(args.widgetParameter, family);
    widget.backgroundColor = new Color(options.theme.tokens.background);
    const model = clockModel(new Date(), options);
    const [w, h] = deviceSize(Device.screenSize(), options.family);
    widget.setPadding(0, 0, 0, 0);
    widget.refreshAfterDate = model.refresh;
    widget.addSpacer();
    const image = widget.addImage(imageFor(drawFace(options, model, w, h, Device.screenScale()), w, h, options.theme.tokens));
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

module.exports = { run };
