const { adapter } = require('./shared.cjs');
const config = require('../../../src/widgets/calendar/config');
const { render } = require('../../../src/widgets/calendar/face');
const { clock, modelFor } = require('../../../src/widgets/calendar/engine'),
  { demo: fixture } = require('../../../src/widgets/calendar/demo');
const now = Date.parse('2026-11-29T18:00:00Z');
module.exports = adapter(config, render, (o, spec) =>
  (() => {
    const c = clock(o, 'en-GB');
    return { model: modelFor(now, c, o, fixture(now, c, o), spec) };
  })(),
);
