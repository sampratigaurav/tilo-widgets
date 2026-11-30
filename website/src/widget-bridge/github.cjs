const { adapter } = require('./shared.cjs');
const config = require('../../../src/widgets/github/config');
const { composition } = require('../../../src/widgets/github/face');
const { viewModel } = require('../../../src/widgets/github/provider'),
  { demo: fixture } = require('../../../src/widgets/github/demo');
module.exports = adapter(config, composition, (o, _spec, _input, demo) => ({
  model: viewModel(fixture(o, demo.density ?? 60), o),
}));
