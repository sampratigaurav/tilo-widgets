const { deviceSize, imageFor } = require('../../platform/scriptable/image');
const { configure, original } = require('./config');
const { getBatteryData, batteryModel } = require('./model');
const { renderBattery } = require('./face');

async function run(defaultParameter) {
  const widget = new ListWidget();
  widget.backgroundColor = new Color(original.background);
  const family = config.widgetFamily;
  if (config.runsInWidget && !['small', 'medium'].includes(family)) {
    widget.addText('Tilo Battery · Small or Medium').textColor = new Color(original.white);
  } else {
    const options = configure(args.widgetParameter || defaultParameter, family);
    widget.backgroundColor = new Color(options.theme.tokens.background);
    const now = new Date();
    const model = batteryModel(getBatteryData(Device, now), options);
    const [w, h] = deviceSize(Device.screenSize(), options.family);
    widget.setPadding(0, 0, 0, 0);
    widget.refreshAfterDate = new Date(+now + model.refreshMinutes * 60000);
    widget.addSpacer();
    const image = widget.addImage(imageFor(renderBattery(options, model, w, h, Device.screenScale()), w, h, options.theme.tokens));
    image.imageSize = new Size(w, h);
    image.applyFittingContentMode();
    image.centerAlignImage();
    widget.addSpacer();
    if (config.runsInApp) {
      if (options.family === 'small') await widget.presentSmall();
      else await widget.presentMedium();
    }
  }
  if (config.runsInWidget) Script.setWidget(widget);
  Script.complete();
}

module.exports = { run };
