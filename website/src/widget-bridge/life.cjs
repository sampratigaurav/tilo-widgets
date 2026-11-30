const { adapter } = require('./shared.cjs');
const config = require('../../../src/widgets/life/config');
const { render } = require('../../../src/widgets/life/face');
const { sample } = require('../../../src/widgets/life/demo'),
  { normalize } = require('../../../src/widgets/life/model');
module.exports = adapter(config, render, (_o, _spec, _input, demo) =>
  (() => {
    const d = sample({ age: demo.age ?? 24, horizon: demo.horizon ?? 90 });
    return { model: normalize(d.profile, d.now) };
  })(),
);
