const { adapter } = require('./shared.cjs');
const config = require('../../../src/widgets/moon/config');
const { render } = require('../../../src/widgets/moon/face');
const { meanModel, demoTime, curveSamples, meanLight } = require('../../../src/widgets/moon/model');
module.exports = adapter(config, render, (o, _spec, _input, demo) =>
  (() => {
    const m = meanModel(demoTime(demo.age ?? 10.2), true);
    if (o.layout === 'lunation')
      m.curve = curveSamples(m.cycle.previousNewMoonMs, m.cycle.nextNewMoonMs, 121, (_, p) =>
        meanLight(p),
      );
    return { model: m };
  })(),
);
