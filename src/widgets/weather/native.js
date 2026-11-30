const { deviceSize, imageFor } = require('../../platform/scriptable/image');
const { configure, original } = require('./config');
const { getWeather } = require('./provider');
const { displayModel } = require('./model');
const { renderWeather } = require('./face');

function scriptableIO() {
  const files = FileManager.local();
  const root = files.joinPath(files.cacheDirectory(), 'tilo-weather-v1');
  const file = key => files.joinPath(root, encodeURIComponent(key) + '.json');
  return {
    now: Date.now,
    read(key) {
      try { return JSON.parse(files.readString(file(key))); }
      catch { return null; }
    },
    write(key, value) {
      try {
        if (!files.fileExists(root)) files.createDirectory(root, true);
        files.writeString(file(key), JSON.stringify(value));
      } catch {
        // Widgets can render fresh data when their local cache is unavailable.
      }
    },
    async location() {
      Location.setAccuracyToKilometer();
      return await Location.current();
    },
    async request(url) {
      const request = new Request(url);
      request.timeoutInterval = 10;
      const response = await request.loadJSON();
      const code = request.response?.statusCode;
      if (code >= 400 || response?.error) throw new Error('Provider unavailable');
      return response;
    },
  };
}

async function run(defaultParameter) {
  const widget = new ListWidget();
  widget.backgroundColor = new Color(original.background);
  const family = config.widgetFamily;
  if (config.runsInWidget && !['small', 'medium'].includes(family)) {
    widget.addText('Tilo Weather · Small or Medium').textColor = new Color(original.white);
  } else {
    const options = configure(args.widgetParameter || defaultParameter, family);
    widget.backgroundColor = new Color(options.theme.tokens.background);
    const data = await getWeather(options, scriptableIO(), Date.now());
    const now = Date.now();
    const model = displayModel(data, options, now);
    const [w, h] = deviceSize(Device.screenSize(), options.family);
    widget.setPadding(0, 0, 0, 0);
    widget.refreshAfterDate = new Date(now + 15 * 60000);
    if (data.location) widget.url = 'https://open-meteo.com/';
    widget.addSpacer();
    const image = widget.addImage(imageFor(renderWeather(options, model, w, h, Device.screenScale()), w, h, options.theme.tokens));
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
