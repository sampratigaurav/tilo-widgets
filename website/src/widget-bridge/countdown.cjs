const { adapter } = require('./shared.cjs');
const config = require('../../../src/widgets/countdown/config');
const { render } = require('../../../src/widgets/countdown/face');
const { sample } = require('../../../src/widgets/countdown/demo'),
  { widgetModel } = require('../../../src/widgets/countdown/select');
module.exports = adapter(config, render, (o, _spec, input, demo) =>
  (() => {
    const d = sample(o.layout, { elapsed: demo.elapsed ?? 57.65 });
    return widgetModel({ ...d.parameter, ...input }, o.family, d.library, d.now, 'UTC');
  })(),
);
