const { adapter } = require('./shared.cjs');
const config = require('../../../src/widgets/clock/config');
const { drawFace } = require('../../../src/widgets/clock/face');
const { clockModel } = require('../../../src/widgets/clock/time');
module.exports = adapter(config, drawFace, (o, _spec, _input, demo) => ({
  model: clockModel(new Date(demo.date ?? '2026-11-29T09:41:00Z'), o),
}));
