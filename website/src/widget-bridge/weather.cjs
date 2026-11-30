const { adapter } = require('./shared.cjs');
const config = require('../../../src/widgets/weather/config');
const { renderWeather } = require('../../../src/widgets/weather/face');
const { example } = require('../../../src/widgets/weather/sample'),
  { displayModel } = require('../../../src/widgets/weather/model');
module.exports = adapter(config, renderWeather, (o, _spec, _input, demo) =>
  (() => {
    const d = example(demo);
    return { model: displayModel(d.model, o, d.now) };
  })(),
);
