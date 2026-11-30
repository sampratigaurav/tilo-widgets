const { adapter } = require('./shared.cjs');
const config = require('../../../src/widgets/battery/config');
const { renderBattery } = require('../../../src/widgets/battery/face');
const { batteryReading, batteryModel } = require('../../../src/widgets/battery/model');
const now = Date.parse('2026-11-29T18:00:00Z');
module.exports = adapter(config, renderBattery, (o, _spec, _input, demo) => ({
  model: batteryModel(
    batteryReading((demo.level ?? 78) / 100, demo.state ?? 'discharging', 'IPHONE', new Date(now)),
    o,
  ),
}));
