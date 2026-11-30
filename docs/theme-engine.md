# Stage 4B universal theme engine

Original is the production theme for all ten widget categories. It remains the default for legacy layout slugs, JSON strings and object parameters.

```json
{"layout":"orbit","theme":"original"}
```

Unknown, inherited, malformed and non-string theme values resolve to Original. IDs are case-sensitive and surrounding whitespace is ignored. Life and Countdown also allow `appearance.theme`. Their order is an own top-level theme, an own incoming appearance theme, a saved instance appearance theme, then Original. A present invalid selection resolves to Original at that position. Saves keep registered alternate IDs in instance appearance, and existing files are read without rewriting them.

Studio imports only registered themes. The Theme control retains the layout, compatible choices and edited appearance values. Unedited sliders and color fields follow the selected theme. Public parameters export the effective ID only when selected explicitly or when it differs from Original. The existing private export flows are separate from theme configuration.

## Author a static theme

A theme is trusted source code. During theme development, inject an isolated registry in tests. Stage 4B production registers only Original.

```js
const { definition } = require('./original');
const { createRegistry } = require('./registry');

const example = {
  ...definition,
  id: 'sample-author-theme',
  label: 'Author sample',
  tokens: { ...definition.tokens, background: '#12182B' },
  typography: { labelFont: 'system' },
};

const catalog = createRegistry([definition, example]);
```

Keep all required tokens, six editions and four presets. Colors use six-digit hex. Geometry accepts gap 0–1, roundness 0–0.5 and 12–120 Clock segments. Glow accepts 0–1 and brightness 0.2–1. The registry validates and freezes its own copy. Use literal relative imports for build-time bundling.

The LED slot handles visual patches. It receives logical coordinates, width, height, intensity, radius, color, glow, options and tokens. Call `emitDefault` exactly once. A patch may specify color, glow and radius. Default rendering handles snapping, intensity, inactive cells and drawing order.

```js
components: {
  led({ intensity, emitDefault }) {
    emitDefault(intensity ? { color: '#C7E9DE', glow: 0 } : {});
  },
}
```

A layout override belongs to an existing category and slug. It receives read-only options and model data, a logical frame with output dimensions and density, and `renderDefault()`. Return rect and text commands in drawing order. Calling `renderDefault()` bypasses the layout override while retaining the active LED slot. Repository Hub keeps its fixed slicing and link geometry and is excluded from layout replacement.

## Visual roles and legacy defaults

- Clock uses theme gap, roundness and segment count. Modular retains its layout glow unless a valid preset or explicit glow is supplied.
- Weather condition colors and Battery state colors map to the selected theme’s existing edition or foreground roles. Weather follows the selected theme’s Night preset when automatic night mode applies.
- Year highlights use the resolved foreground and lavender roles, while custom accents retain their existing priority.
- GitHub uses a themed inactive and highest-intensity contribution cell. Intermediate levels retain their existing data scale.
- Calendar retains its event state and density colors, including native user calendar colors. Day and Moon retain visual encodings for sleep, current intervals, shadows and astronomical events.
- Countdown resolves event palette IDs against theme editions and retains explicit event icon colors and urgency signals. Life keeps its present, memory and future roles, including an alternate marker when the foreground is green.
- The version 1 token set has no module-surface role. Layout-specific panel surfaces and the static Original icon and layout galleries remain fixed. Original legacy exports cover compatibility callers, direct drawing helpers and native unsupported-family placeholders. The four Phase 1 scripts use their own renderer.

Run `npm run build`, `npm run check:dist` and `npm test` after editing. `npm run check:studios -- --themes` tests the generated HTML in offline Chrome using an isolated fixture. The fixture is also injected into temporary in-memory Scriptable test bundles.
