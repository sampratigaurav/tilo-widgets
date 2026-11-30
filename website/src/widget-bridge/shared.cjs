const { paintCommands } = require('../../../src/platform/browser/canvas');

function adapter(config, draw, create) {
  const layouts = config.layouts ?? config.registry;
  function preview(selection, parameter, demo = {}, density = 3) {
    const spec = layouts[selection.layout];
    if (!Object.hasOwn(layouts, selection.layout) || spec.family !== selection.family)
      throw new Error('Invalid layout and family.');
    const input = { ...parameter, layout: selection.layout };
    // Fixtures use a fixed observational timezone. The serialized setting remains user-selected.
    if (input.timezone === undefined || input.timezone === 'device') input.timezone = 'UTC';
    const options = config.configure(input, selection.family);
    const result = create(options, spec, input, demo);
    const actual = result.options ?? options;
    const [width, height] = config.reference[selection.family];
    return {
      commands: draw(actual, result.model, width, height, density),
      tokens: actual.theme.tokens,
      width,
      height,
    };
  }
  function paint(canvas, selection, parameter, demo = {}, density = 3) {
    const { commands, tokens, width, height } = preview(selection, parameter, demo, density);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    paintCommands(canvas, commands, width, height, density, tokens);
  }
  return {
    configure: config.configure,
    describe: (layout) => (Object.hasOwn(layouts, layout) ? layouts[layout] : null),
    preview,
    paint,
  };
}
module.exports = { adapter };
