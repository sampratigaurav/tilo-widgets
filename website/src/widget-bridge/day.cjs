const { adapter } = require('./shared.cjs');
const config = require('../../../src/widgets/day/config');
const { render } = require('../../../src/widgets/day/face');
const { dayModel } = require('../../../src/widgets/day/engine');
const now = Date.parse('2026-11-29T18:00:00Z');
module.exports = adapter(config, render, (o) => ({ model: dayModel(now, o) }));
