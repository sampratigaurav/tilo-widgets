const { adapter } = require('./shared.cjs');
const config = require('../../../src/widgets/year/config');
const { renderYear } = require('../../../src/widgets/year/face');
const { calendar } = require('../../../src/core/year-calendar');
module.exports = adapter(config, renderYear, () => ({ model: calendar(2026, 11, 29) }));
