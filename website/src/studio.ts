import type { Layout, Category } from './content/site';
import {
  appearance,
  categoryControls,
  demoControls,
  fallbackDemo,
  type Value,
  type Control,
} from './studio-controls';

type Fields = Record<string, Value>;
type PreviewEngine = {
  configure(input: Record<string, unknown>, family: string): Record<string, unknown>;
  describe(layout: string): { family: string } | null;
  paint(
    canvas: HTMLCanvasElement,
    row: Layout,
    params: Record<string, unknown>,
    demo: Fields,
    density: number,
  ): void;
};
const storageKey = 'tilo.web.draft.v1';
const cap = 65536;
const safeKeys = new Set(['__proto__', 'constructor', 'prototype']);
function safeObject(value: unknown): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  )
    throw Error('Use a settings JSON object.');
  const walk = (item: unknown, depth = 0) => {
    if (depth > 12) throw Error('Settings are nested too deeply.');
    if (item && typeof item === 'object')
      for (const [key, value] of Object.entries(item)) {
        if (safeKeys.has(key)) throw Error('The settings include an unsafe key.');
        walk(value, depth + 1);
      }
  };
  walk(value);
  return value as Record<string, unknown>;
}
const own = (p: object, key: string) => Object.hasOwn(p, key);
const pretty = (value: Value) =>
  String(value)
    .replaceAll('-', ' ')
    .replace(/^./, (s) => s.toUpperCase());
const plain = (value: unknown) =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

export async function wireStudio(root: HTMLElement) {
  const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
  const category = byId<HTMLSelectElement>('studio-category'),
    family = byId<HTMLSelectElement>('studio-family'),
    layout = byId<HTMLSelectElement>('studio-layout');
  const status = byId('studio-status'),
    fallback = byId('preview-fallback'),
    canvas = byId<HTMLCanvasElement>('studio-canvas');
  const exportButton = byId<HTMLButtonElement>('studio-export'),
    retry = byId<HTMLButtonElement>('retry-preview');
  const guide = byId<HTMLAnchorElement>('studio-guide');
  const asset = (path: string) => root.dataset.assets! + path;
  const notice = (message = '') => {
    status.textContent = message;
  };
  let catalog: { categories: Category[]; layouts: Layout[] };
  try {
    const response = await fetch(root.dataset.catalog!);
    if (!response.ok) throw Error('Catalog unavailable.');
    catalog = await response.json();
  } catch {
    notice('Studio could not load. Reload this page or open the installation guide.');
    return;
  }
  const all = catalog.layouts;
  const get = (key: string) => catalog.categories.find((row) => row.key === key);
  const lookup = (c: string, l: string) => all.find((r) => r.category === c && r.layout === l);
  const defaultRow = (c: Category, f?: string) => {
    const defaults = c.defaults as Record<string, string>;
    const next =
      f && defaults[f]
        ? f
        : (Object.keys(defaults).find((key) => key === 'medium') ?? Object.keys(defaults)[0]);
    return lookup(c.key, defaults[next])!;
  };
  const initial = lookup('clock', 'signature')!;
  const q = new URLSearchParams(location.search);
  let row = initial,
    edited: Fields = {},
    demo: Fields = {},
    explicitTheme = false,
    message = '',
    serial = '',
    epoch = 0,
    timer = 0,
    renderId = 0;
  let lastCatalog: PreviewEngine | null = null;
  let objectURL = '';
  let dirty = false;
  let storageTrouble = false;
  const engineCache = new Map<string, Promise<PreviewEngine>>();
  const load = (r: Layout) => {
    if (!engineCache.has(r.category)) {
      const task = import(/* @vite-ignore */ asset(get(r.category)!.engine))
        .then((module) => module.default as PreviewEngine)
        .catch((error) => {
          engineCache.delete(r.category);
          throw error;
        });
      engineCache.set(r.category, task);
    }
    return engineCache.get(r.category)!;
  };
  function scoped(row: Layout, p: Fields) {
    return [...appearance(row), ...categoryControls(row)].filter(
      (control) => !control.visible || control.visible(row, p),
    );
  }
  function parseField(control: Control, value: unknown): Value {
    if (control.kind === 'toggle' && typeof value === 'boolean') return value;
    if (control.kind === 'choice' && control.values!.includes(value as Value)) return value as Value;
    if (control.kind === 'number' && typeof value === 'number' && Number.isFinite(value))
      return Math.max(control.min!, Math.min(control.max!, value));
    if (control.kind === 'text' && typeof value === 'string' && value.length <= 65) {
      if (control.key.toLowerCase().includes('timezone') && value !== 'device') {
        try {
          new Intl.DateTimeFormat('en', { timeZone: value });
        } catch {
          throw Error('Enter a recognized timezone.');
        }
      }
      if (
        control.key.endsWith('Time') ||
        ['workStart', 'workEnd', 'customStart', 'customEnd'].includes(control.key)
      ) {
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw Error('Enter times as HH:MM.');
      }
      return value;
    }
    throw Error('Check the value for ' + control.label + '.');
  }
  function widgetParams(r: Layout, raw: Fields, withTheme = explicitTheme) {
    const p: Record<string, unknown> = { layout: r.layout, ...(withTheme ? { theme: 'original' } : {}) };
    for (const field of scoped(r, raw)) {
      if (!own(raw, field.key)) continue;
      const value = raw[field.key];
      if (r.category === 'weather' && field.key === 'temperature') p.units = { temperature: value };
      else if (r.category === 'battery' && ['low', 'critical'].includes(field.key))
        p.thresholds = { ...plain(p.thresholds), [field.key]: value };
      else if (!(r.category === 'calendar' && field.key === 'selectionMode')) p[field.key] = value;
    }
    if (r.category === 'battery' && p.thresholds) {
      const t = plain(p.thresholds);
      if (typeof t.low === 'number' && typeof t.critical === 'number' && t.critical >= t.low)
        t.critical = t.low - 1;
    }
    return p;
  }
  function normalize(r: Layout, raw: Fields, engine: PreviewEngine) {
    const params = widgetParams(r, raw);
    const config = engine.configure(params, r.family);
    if (config.layout !== r.layout || config.family !== r.family || config.themeId !== 'original')
      throw Error('Settings did not match the selected widget.');
    const out: Fields = {};
    for (const field of scoped(r, raw)) {
      const key = field.key;
      if (!own(raw, key)) continue;
      const normalized =
        r.category === 'weather' && key === 'temperature'
          ? plain(config.units).temperature
          : r.category === 'battery' && ['low', 'critical'].includes(key)
            ? plain(config.thresholds)[key]
            : r.category === 'calendar' && key === 'selectionMode'
              ? raw[key]
              : config[key];
      if (
        typeof normalized === 'string' ||
        typeof normalized === 'boolean' ||
        typeof normalized === 'number'
      )
        out[key] = normalized;
    }
    return out;
  }
  function importDesign(raw: string) {
    if (new TextEncoder().encode(raw).length > cap) throw Error('Settings must be 64 KiB or smaller.');
    const text = raw.trim();
    const slug = lookup(row.category, text);
    if (slug) return { row: slug, edits: {}, theme: false, adjusted: false };
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw Error('Paste valid settings JSON or a layout key for this category.');
    }
    const source = safeObject(parsed);
    const envelope = own(source, 'version');
    if (envelope && source.version !== 1) throw Error('This settings version is unsupported.');
    const parameter = envelope ? safeObject(source.parameter) : source;
    const categoryKey = envelope ? source.category : row.category;
    if (typeof categoryKey !== 'string' || !get(categoryKey))
      throw Error('Choose a supported category.');
    const name = parameter.layout ?? (envelope ? null : row.layout);
    const target = typeof name === 'string' ? lookup(categoryKey, name) : undefined;
    if (!target || (envelope && source.family !== target.family))
      throw Error('The layout and size do not match this category.');
    const nested = ['life', 'countdown'].includes(categoryKey) ? plain(parameter.appearance) : {};
    const theme = own(parameter, 'theme')
      ? parameter.theme
      : own(nested, 'theme')
        ? nested.theme
        : undefined;
    const themePresent = own(parameter, 'theme') || own(nested, 'theme');
    const shapes = {
      ...plain(parameter.appearance),
      ...plain(parameter.content),
      ...plain(parameter.matrix),
      ...parameter,
    };
    if (own(shapes, 'glowIntensity') && !own(shapes, 'glow')) shapes.glow = shapes.glowIntensity;
    if (own(shapes, 'cornerRadiusRatio') && !own(shapes, 'roundness'))
      shapes.roundness = shapes.cornerRadiusRatio;
    if (categoryKey === 'weather' && own(plain(parameter.units), 'temperature'))
      shapes.temperature = plain(parameter.units).temperature;
    if (categoryKey === 'battery') Object.assign(shapes, plain(parameter.thresholds));
    if (categoryKey === 'calendar') delete shapes.selectionMode;
    let adjusted = themePresent && theme !== 'original';
    const values: Fields = {};
    const fields = new Map(
      [...appearance(target), ...categoryControls(target)].map((field) => [field.key, field]),
    );
    for (const [key, value] of Object.entries(shapes)) {
      const field = fields.get(key);
      if (!field) {
        if (!['layout', 'theme'].includes(key)) adjusted = true;
        continue;
      }
      values[key] = parseField(field, value);
      if (values[key] !== value) adjusted = true;
    }
    return { row: target, edits: values, theme: themePresent, adjusted };
  }
  function restoreDraft() {
    try {
      const draft = localStorage.getItem(storageKey);
      if (draft) {
        const d = importDesign(draft);
        row = d.row;
        edited = d.edits;
        explicitTheme = d.theme;
      }
    } catch {}
  }
  const hashPreset = location.hash.startsWith('#preset=') ? location.hash.slice('#preset='.length) : '';
  if (hashPreset) {
    try {
      const d = importDesign(decodeURIComponent(hashPreset));
      row = d.row;
      edited = d.edits;
      explicitTheme = d.theme;
      message = 'Shared preset loaded.';
    } catch {
      restoreDraft();
    }
  } else if (q.has('category') || q.has('layout') || q.has('family') || q.has('theme')) {
    const c = get(q.get('category') ?? 'clock') ?? get('clock')!;
    const target = lookup(c.key, q.get('layout') ?? '');
    const f = q.get('family');
    row = target && (!f || f === target.family) ? target : defaultRow(c, f ?? undefined);
    explicitTheme = q.has('theme');
    if (
      (q.has('category') && !get(q.get('category')!)) ||
      (q.has('layout') && target !== row) ||
      (f && f !== row.family) ||
      (explicitTheme && q.get('theme') !== 'original')
    )
      message = 'Some link settings were unavailable. Studio opened a supported Original layout.';
  } else restoreDraft();
  const layoutPicker = byId('layout-picker');
  function syncChoices() {
    const c = get(row.category)!;
    category.value = row.category;
    family.replaceChildren(...Object.keys(c.defaults).map((key) => new Option(pretty(key), key)));
    family.value = row.family;
    const matching = all.filter((x) => x.category === row.category && x.family === row.family);
    layout.replaceChildren(...matching.map((x) => new Option(x.label, x.layout)));
    layout.value = row.layout;
    layoutPicker.replaceChildren(
      ...matching.map((item) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'layout-pick';
        button.setAttribute('aria-pressed', String(item.layout === row.layout));
        const img = document.createElement('img');
        img.src = asset(item.image);
        img.alt = '';
        img.loading = 'lazy';
        img.width = item.width * 2;
        img.height = item.height * 2;
        const caption = document.createElement('span');
        caption.textContent = item.label;
        button.append(img, caption);
        button.addEventListener('click', () => choose(item));
        return button;
      }),
    );
    guide.href =
      root.dataset.install +
      row.category +
      '/?' +
      new URLSearchParams({ layout: row.layout, family: row.family });
    byId('studio-caption').textContent = row.label + ' · ' + pretty(row.family) + ' · Sample data';
  }
  function persist() {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify({
            version: 1,
            category: row.category,
            family: row.family,
            parameter: JSON.parse(serial),
          }),
        );
      } catch {
        if (!storageTrouble) {
          storageTrouble = true;
          notice('Browser storage is unavailable. Studio still works for this visit.');
        }
      }
    }, 200);
  }
  function createControl(field: Control, value: unknown, onCommit: (value: Value) => void) {
    const label = document.createElement('label');
    const title = document.createElement('span');
    title.textContent = field.label;
    label.append(title);
    if (field.kind === 'choice') {
      const input = document.createElement('select');
      for (const option of field.values!) input.add(new Option(pretty(option), String(option)));
      input.value = String(value ?? field.values![0]);
      input.addEventListener('change', () => {
        const item = field.values!.find((x) => String(x) === input.value);
        if (item !== undefined) onCommit(item);
      });
      label.append(input);
    } else {
      const input = document.createElement('input');
      if (field.kind === 'toggle') {
        input.type = 'checkbox';
        input.checked = Boolean(value);
      } else if (field.kind === 'number') {
        input.type = 'number';
        input.min = String(field.min);
        input.max = String(field.max);
        input.step = String(field.step);
        input.value = String(value ?? field.min);
      } else {
        input.type = 'text';
        input.maxLength = 65;
        input.value = String(value ?? '');
      }
      input.addEventListener('change', () =>
        onCommit(
          input.type === 'checkbox'
            ? input.checked
            : input.type === 'number'
              ? input.valueAsNumber
              : input.value,
        ),
      );
      label.append(input);
    }
    return label;
  }
  function rebuildControls(config: Record<string, unknown>) {
    const states = { ...config, ...edited } as Fields;
    const mount = (id: string, list: Control[], samples = false) => {
      const container = byId(id);
      const active = document.activeElement;
      const selected =
        active instanceof HTMLElement && container.contains(active) ? active.dataset.key : null;
      container.replaceChildren(
        ...list
          .filter((control) => !control.visible || control.visible(row, states))
          .map((field) => {
            const value = samples
              ? (demo[field.key] ??
                (row.category === 'moon' && field.key === 'age' ? 10.2 : fallbackDemo[field.key]))
              : (states[field.key] ??
                (row.category === 'weather'
                  ? plain(config.units)[field.key]
                  : row.category === 'battery'
                    ? plain(config.thresholds)[field.key]
                    : undefined));
            const label = createControl(field, value, (value) => {
              try {
                (samples ? demo : edited)[field.key] = parseField(field, value);
                if (!samples && field.key === 'preset') {
                  delete edited.glow;
                  delete edited.brightness;
                }
                dirty = true;
                render();
              } catch (error) {
                notice((error as Error).message);
              }
            });
            label.querySelector('input,select')!.setAttribute('data-key', field.key);
            return label;
          }),
      );
      if (selected)
        container.querySelector<HTMLElement>('[data-key="' + CSS.escape(selected) + '"]')?.focus();
    };
    mount('appearance-controls', appearance(row));
    mount('content-controls', categoryControls(row));
    mount('demo-controls', demoControls[row.category] ?? [], true);
    byId('demo-panel').hidden = !demoControls[row.category]?.length;
  }
  async function render() {
    const run = ++epoch,
      r = row;
    syncChoices();
    exportButton.disabled = true;
    retry.hidden = true;
    try {
      const engine = await load(r);
      if (run !== epoch) return;
      lastCatalog = engine;
      const normalized = normalize(r, edited, engine);
      const params = widgetParams(r, normalized);
      const raw = engine.configure(params, r.family);
      rebuildControls(raw);
      if (renderId) cancelAnimationFrame(renderId);
      renderId = requestAnimationFrame(() => {
        if (run !== epoch) return;
        try {
          const demoParams =
            r.category === 'calendar'
              ? {
                  selectionMode: 'all',
                  eventDetails: 'full',
                  ...params,
                  ...(edited.selectionMode ? { selectionMode: edited.selectionMode } : {}),
                }
              : params;
          engine.paint(canvas, r, demoParams, demo, Math.max(1, Math.min(devicePixelRatio, 3)));
          canvas.setAttribute('aria-label', r.alt);
          canvas.hidden = false;
          fallback.hidden = true;
          serial = JSON.stringify(params, null, 2);
          exportButton.disabled = false;
          notice(message);
          message = '';
          persist();
        } catch {
          fail(r);
        }
      });
    } catch {
      if (run === epoch) fail(r);
    }
  }
  function fail(r: Layout) {
    const img = document.createElement('img');
    img.className = 'art';
    img.src = asset(r.image);
    img.width = r.width * 2;
    img.height = r.height * 2;
    img.alt = r.alt;
    fallback.replaceChildren(img);
    fallback.hidden = false;
    canvas.hidden = true;
    retry.hidden = false;
    notice('The live preview could not render. The catalog preview is shown instead.');
  }
  retry.addEventListener('click', () => void render());
  function choose(target: Layout, changeCategory = false) {
    if (changeCategory) {
      const compatible = ['preset', 'glow', 'brightness', 'roundness'];
      edited = Object.fromEntries(Object.entries(edited).filter(([key]) => compatible.includes(key)));
      demo = {};
    } else
      edited = Object.fromEntries(
        Object.entries(edited).filter(([key]) =>
          scoped(target, edited).some((field) => field.key === key),
        ),
      );
    row = target;
    dirty = true;
    void render();
  }
  category.addEventListener('change', () => choose(defaultRow(get(category.value)!), true));
  family.addEventListener('change', () => {
    message = 'Selected the default layout for ' + pretty(family.value) + '.';
    choose(defaultRow(get(row.category)!, family.value));
  });
  layout.addEventListener('change', () => choose(lookup(row.category, layout.value)!));
  byId('widget-theme').addEventListener('change', () => {
    explicitTheme = true;
    void render();
  });
  byId('reset-appearance').addEventListener('click', () => {
    for (const field of appearance(row)) delete edited[field.key];
    message = 'Appearance reset.';
    void render();
  });
  byId('studio-reset').addEventListener('click', () => {
    if (dirty && !confirm('Reset all settings to the default design?')) return;
    row = initial;
    edited = {};
    demo = {};
    dirty = false;
    explicitTheme = false;
    message = 'Studio reset.';
    void render();
  });
  const tabMedia = matchMedia('(max-width:760px)');
  let tab = 'layout';
  function showPanel() {
    for (const pane of root.querySelectorAll<HTMLElement>('[data-pane]'))
      pane.hidden = tabMedia.matches && pane.dataset.pane !== tab;
    for (const button of root.querySelectorAll('[data-panel]'))
      button.setAttribute('aria-pressed', String((button as HTMLElement).dataset.panel === tab));
    root.querySelector<HTMLElement>('.inspector')!.hidden = tabMedia.matches && tab === 'layout';
  }
  for (const button of root.querySelectorAll<HTMLElement>('[data-panel]'))
    button.addEventListener('click', () => {
      tab = button.dataset.panel!;
      showPanel();
    });
  tabMedia.addEventListener('change', showPanel);
  showPanel();
  const importDialog = byId<HTMLDialogElement>('import-dialog'),
    exportDialog = byId<HTMLDialogElement>('export-dialog');
  const input = byId<HTMLTextAreaElement>('import-payload'),
    importError = byId('import-error');
  for (const dialog of [importDialog, exportDialog])
    dialog.querySelector('[data-close]')!.addEventListener('click', () => dialog.close());
  const importButton = byId('studio-import');
  importButton.addEventListener('click', () => {
    importError.textContent = '';
    importDialog.showModal();
    input.focus();
  });
  importDialog.addEventListener('close', () => importButton.focus());
  exportDialog.addEventListener('close', () => {
    if (objectURL) URL.revokeObjectURL(objectURL);
    exportButton.focus();
  });
  byId<HTMLInputElement>('import-file').addEventListener('change', async (event) => {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (file.size > cap) {
      importError.textContent = 'Settings must be 64 KiB or smaller.';
      return;
    }
    try {
      input.value = await file.text();
      importError.textContent = '';
    } catch {
      importError.textContent = 'The settings file could not be read.';
    }
  });
  byId('import-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = importDialog.querySelector<HTMLButtonElement>('[type=submit]')!;
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      const candidate = importDesign(input.value);
      const engine = await load(candidate.row);
      const accepted = normalize(candidate.row, candidate.edits, engine);
      if (!importDialog.open) return;
      row = candidate.row;
      edited = accepted;
      demo = {};
      explicitTheme = candidate.theme;
      dirty = true;
      message = candidate.adjusted
        ? 'Settings imported. Unsupported or preview-only fields were omitted, and values were normalized.'
        : 'Settings imported.';
      importDialog.close();
      void render();
    } catch (error) {
      importError.textContent = (error as Error).message + ' Your current design was preserved.';
    } finally {
      submit.disabled = false;
    }
  });
  exportButton.addEventListener('click', () => {
    if (!lastCatalog || !serial) return;
    byId('export-design').textContent =
      get(row.category)!.label + ' · ' + row.label + ' · ' + pretty(row.family) + ' · Original';
    const script = byId<HTMLAnchorElement>('export-script');
    script.href = asset(get(row.category)!.script);
    script.textContent = 'Download ' + get(row.category)!.script.split('/').at(-1);
    byId<HTMLAnchorElement>('export-guide').href = guide.href;
    const field = byId<HTMLTextAreaElement>('export-json');
    field.value = serial;
    objectURL = URL.createObjectURL(new Blob([serial + '\n'], { type: 'application/json' }));
    byId<HTMLAnchorElement>('download-settings').href = objectURL;
    byId('export-result').textContent = '';
    exportDialog.showModal();
  });
  byId('copy-script').addEventListener('click', async () => {
    const result = byId('export-result');
    try {
      const response = await fetch(asset(get(row.category)!.script));
      if (!response.ok) throw Error('Script unavailable.');
      await navigator.clipboard.writeText(await response.text());
      result.textContent = 'Script copied. Paste into a new Scriptable script.';
    } catch {
      result.textContent = 'Could not copy script. Use Download script instead.';
    }
  });
  byId('copy-settings').addEventListener('click', async () => {
    const output = byId<HTMLTextAreaElement>('export-json'),
      result = byId('export-result');
    try {
      await navigator.clipboard.writeText(output.value);
      result.textContent = 'Settings copied. Paste into Parameter.';
    } catch {
      output.focus();
      output.select();
      result.textContent = 'Clipboard unavailable. Copy the selected text manually.';
    }
  });
  byId('copy-share').addEventListener('click', async () => {
    const result = byId('export-result');
    try {
      const url = new URL(location.href);
      url.search = '';
      url.hash =
        'preset=' +
        encodeURIComponent(
          JSON.stringify({ category: row.category, family: row.family, parameter: JSON.parse(serial) }),
        );
      await navigator.clipboard.writeText(url.toString());
      result.textContent = 'Share link copied.';
    } catch {
      result.textContent = 'Could not copy share link.';
    }
  });
  void render();
}
