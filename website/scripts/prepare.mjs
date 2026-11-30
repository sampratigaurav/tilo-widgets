import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, rm, writeFile, copyFile, mkdtemp, rename } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { build } from 'esbuild';
import ts from 'typescript';

const web = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(web, '..');
const require = createRequire(import.meta.url);
const manifest = require('../../scripts/original-entries.cjs');
const baseline = require('../../test/fixtures/original-layouts.json');
const editorial = require('../src/content/categories.json');
const sha = (data) => createHash('sha256').update(data).digest('hex');
const previewSite = process.env.TILO_PUBLIC !== '1';
if (!previewSite)
  throw new Error('Public build requires a verified tagged Original release and launch approval.');
const base = (process.env.TILO_BASE ?? '/').replace(/\/$/, '') + '/';
if (!/^(?:\/[\w-]+)*\/$/.test(base)) throw new Error('Invalid site base.');
execFileSync(process.execPath, ['scripts/build.cjs', '--check'], { cwd: root, stdio: 'inherit' });
const revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const stage = await mkdtemp(join(web, '.generated-stage-'));
const output = join(stage, 'public');
const chunks = new Map();
const meta = { version: 1, revision, preview: true, base, categories: [], layouts: [], files: [] };

const pureProviders = {
  name: 'tilo-pure-provider-exports',
  setup(plugin) {
    plugin.onLoad(
      { filter: /[/\\]widgets[/\\](?:github|weather|calendar)[/\\]provider\.js$/ },
      async ({ path }) => {
        const source = await readFile(path, 'utf8');
        const parsed = ts.createSourceFile(path, source, ts.ScriptTarget.ESNext, true, ts.ScriptKind.JS);
        const github = path.includes('/github/');
        const name = github ? 'viewModel' : path.includes('/calendar/') ? 'normalizeEvents' : 'dateKey';
        const view = parsed.statements.find(
          (node) => ts.isFunctionDeclaration(node) && node.name?.text === name,
        );
        if (!view) throw new Error('Pure provider export moved: ' + name);
        const imports = github
          ? "const {add,dayList,stats,streaks}=require('./calendar'); const minute=60000;\n"
          : name === 'normalizeEvents'
            ? "const { day, overlaps }=require('./engine');\n"
            : '';
        return {
          contents: imports + view.getText(parsed) + '\nmodule.exports={' + name + '};',
          resolveDir: dirname(path),
        };
      },
    );
  },
};
const label = (value) =>
  value
    .split('-')
    .map((x) => x.charAt(0).toUpperCase() + x.slice(1))
    .join(' ');
try {
  for (const path of ['engine', 'previews', 'downloads', 'guides'])
    await mkdir(join(output, path), { recursive: true });
  for (const item of manifest) {
    const key = item.category,
      category = editorial[key];
    if (!category) throw new Error('Missing editorial category ' + key);
    const config = require('../../src/widgets/' + key + '/config.js');
    const registry = config.layouts ?? config.registry;
    const defaults = Object.fromEntries(
      Object.keys(config.reference).map((family) => [family, config.configure({}, family).layout]),
    );
    if (
      JSON.stringify(Object.entries(defaults).sort()) !==
      JSON.stringify(Object.entries(baseline[key].defaults).sort())
    )
      throw new Error('Default drift ' + key);
    const categoryRows = Object.entries(registry).map(([layout, spec]) => {
      const fixed = baseline[key].entries[layout];
      if (fixed?.id !== spec.id || fixed.family !== spec.family)
        throw new Error('Registry drift ' + key + '/' + layout);
      const [width, height] = config.reference[spec.family];
      return {
        key: key + ':' + layout,
        category: key,
        layout,
        id: spec.id,
        family: spec.family,
        width,
        height,
        label: label(layout),
        summary: category.summary,
        theme: 'original',
        availability: 'candidate',
        tags: [key, spec.family, 'original', spec.id],
        route: 'widgets/' + key + '/' + layout + '/',
        guide: 'install/' + key + '/',
        thumbnailId: key + '-' + layout,
        capabilities: Object.entries(spec)
          .filter(([, v]) => v === true)
          .map(([k]) => k),
      };
    });
    if (!registry[category.featured]) throw new Error('Missing featured layout ' + key);
    const bundle = await build({
      entryPoints: [join(web, 'src/widget-bridge', key + '.cjs')],
      bundle: true,
      format: 'esm',
      platform: 'browser',
      target: 'es2022',
      minify: true,
      write: false,
      metafile: true,
      logLevel: 'silent',
      plugins: [pureProviders],
    });
    for (const file of Object.keys(bundle.metafile.inputs)) {
      const path = file.replaceAll('\\', '/');
      if (
        /\/widgets\/[^/]+\/(native|setup|studio)\.js$/.test(path) ||
        /\/platform\/scriptable\//.test(path) ||
        (/\/widgets\/[^/]+\/provider\.js$/.test(path) &&
          !['github', 'weather', 'calendar'].some((key) => path.endsWith('/' + key + '/provider.js')))
      )
        throw new Error('Forbidden browser module: ' + file);
    }
    const js = bundle.outputFiles[0].text;
    if (/api\.github\.com|\bKeychain\s*\.|\bFileManager\s*\./.test(js))
      throw new Error('Native I/O leaked into ' + key);
    const engine = 'engine/' + key + '-' + sha(js).slice(0, 12) + '.js';
    await writeFile(join(output, engine), js);
    chunks.set(key, js);
    const assets = [];
    for (const rel of [item.script, item.studio]) {
      const name = rel.split('/').at(-1),
        data = await readFile(join(root, rel));
      const path = 'downloads/' + name;
      await writeFile(join(output, path), data);
      assets.push(path);
      meta.files.push({ path, sha256: sha(data), bytes: data.length });
    }
    const guide = 'guides/' + key + '.md';
    const guideName = key === 'year' ? 'original-year' : 'original-' + key;
    await copyFile(join(root, 'docs', guideName + '.md'), join(output, guide));
    meta.categories.push({
      key,
      ...category,
      defaults,
      engine,
      script: assets[0],
      offlineStudio: assets[1],
      guide,
      count: categoryRows.length,
    });
    meta.layouts.push(...categoryRows);
  }
  if (meta.layouts.length !== 159 || new Set(meta.layouts.map((row) => row.route)).size !== 159)
    throw new Error('Expected 159 unique layouts.');
  let launchOptions = {
    headless: true,
    executablePath: process.env.CHROME_BIN || undefined,
    args: ['--disable-background-networking'],
  };
  if (!process.env.CHROME_BIN && process.env.VERCEL) {
    const sparticuz = (await import('@sparticuz/chromium')).default;
    launchOptions = {
      headless: true,
      executablePath: await sparticuz.executablePath(),
      args: [...sparticuz.args, '--disable-background-networking'],
    };
  }
  const browser = await chromium.launch(launchOptions);
  try {
    const page = await browser.newPage({ locale: 'en-GB', timezoneId: 'UTC', offline: true });
    page.on('request', (request) => {
      if (request.url().startsWith('http')) throw new Error('Unexpected preview network request');
    });
    await page.setContent('<canvas></canvas>');
    await page.evaluate(() => document.fonts.ready.then(() => true));
    for (const [category, js] of chunks) {
      await page.evaluate(async (text) => {
        const url = URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
        try {
          window.engine = (await import(url)).default;
        } finally {
          URL.revokeObjectURL(url);
        }
      }, js);
      for (const row of meta.layouts.filter((row) => row.category === category)) {
        const preview = await page.evaluate((selection) => {
          const canvas = document.querySelector('canvas');
          const config = {
            theme: 'original',
            ...(selection.category === 'calendar'
              ? { selectionMode: 'all', eventDetails: 'full', locale: 'en-GB' }
              : {}),
          };
          window.engine.paint(canvas, selection, config, {}, 2);
          const ctx = canvas.getContext('2d');
          const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
          if (!pixels.some((value, i) => i % 4 !== 3 && value !== pixels[i % 4]))
            throw new Error('Empty preview ' + selection.key);
          const layoutData = window.engine.preview(selection, config, {});
          return {
            uri: canvas.toDataURL('image/png').split(',')[1],
            width: canvas.width,
            height: canvas.height,
            commands: JSON.stringify(layoutData.commands),
          };
        }, row);
        if (preview.width !== row.width * 2 || preview.height !== row.height * 2)
          throw new Error('Preview geometry drift ' + row.key);
        const bytes = Buffer.from(preview.uri, 'base64'),
          checksum = sha(bytes);
        row.image = 'previews/' + row.thumbnailId + '-' + checksum.slice(0, 12) + '.png';
        row.alt = row.label + ' ' + row.category + ' widget, ' + row.family + ' size with sample data';
        row.previewHash = checksum;
        row.commandHash = sha(preview.commands);
        await writeFile(join(output, row.image), bytes);
      }
    }
  } finally {
    await browser.close();
  }
  await writeFile(join(output, 'catalog.json'), JSON.stringify(meta));
  await copyFile(join(root, 'src/widgets/moon/vendor/LICENSE'), join(output, 'astronomy-license.txt'));
  await writeFile(join(stage, 'catalog.json'), JSON.stringify(meta));
  await mkdir(join(web, 'public'), { recursive: true });
  const destination = join(web, 'public/generated');
  await rm(destination, { recursive: true, force: true });
  await rename(output, destination);
  await mkdir(join(web, '.generated'), { recursive: true });
  await copyFile(join(stage, 'catalog.json'), join(web, '.generated/catalog.json'));
  console.log(
    'Staged ' +
      meta.layouts.length +
      ' real previews and ' +
      meta.files.length +
      ' verified release-candidate downloads.',
  );
} finally {
  await rm(stage, { recursive: true, force: true });
}
