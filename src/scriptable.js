const { providers } = require('./providers');
const { preferences, palette } = require('./theme');
const { sizes } = require('./sizing');
const { render } = require('./renderer');

async function run(widgetName, settings) {
  const options = preferences(args.widgetParameter, settings);
  const appearance = palette(options, Device.isUsingDarkAppearance());
  const family = config.widgetFamily || settings.previewSize;
  const model = providers[widgetName](new Date(), options, Device);
  const widget = render(model, family, appearance);

  if (config.runsInWidget) {
    Script.setWidget(widget);
  } else if (config.runsInApp) {
    const supported = Object.prototype.hasOwnProperty.call(sizes, family) ? family : 'small';
    const method = 'present' + supported[0].toUpperCase() + supported.slice(1);
    await widget[method]();
  }
  Script.complete();
}

module.exports = { run };
