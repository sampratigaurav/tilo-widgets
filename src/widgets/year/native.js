const { deviceSize, imageFor } = require('../../platform/scriptable/image');
const { configure, original } = require('./config');
const { yearAt } = require('../../core/year-calendar');
const { renderYear } = require('./face');

async function run(defaultParameter) {
  const widget = new ListWidget();
  widget.backgroundColor = new Color(original.background);
  const family = config.widgetFamily;
  if (config.runsInWidget && !['small', 'medium'].includes(family)) {
    widget.addText('Tilo Year · Small or Medium').textColor = new Color(original.white);
  } else {
    const options = configure(args.widgetParameter || defaultParameter, family);
    widget.backgroundColor = new Color(options.theme.tokens.background);
    const model = yearAt(new Date(), options);
    const [w, h] = deviceSize(Device.screenSize(), options.family);
    widget.setPadding(0, 0, 0, 0);
    widget.refreshAfterDate = model.refresh;
    widget.addSpacer();
    const image = widget.addImage(imageFor(renderYear(options, model, w, h, Device.screenScale()), w, h, options.theme.tokens));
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
