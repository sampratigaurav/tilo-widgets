import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
const site = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(site, 'dist'),
  generated = join(dist, 'generated');
const catalog = JSON.parse(await readFile(join(generated, 'catalog.json'), 'utf8'));
const base = catalog.base;
const digest = (data) => createHash('sha256').update(data).digest('hex');
const files = await readdir(dist, { recursive: true });
const urls = new Set(files);
const html = files.filter((path) => path.endsWith('.html') && !path.startsWith('generated/'));
if (html.length !== 196) throw Error('Expected 196 P0 routes, received ' + html.length);
const hashes = new Set();
for (const path of html) {
  const source = await readFile(join(dist, path), 'utf8');
  if (!source.includes('content="noindex, nofollow"')) throw Error('Preview noindex missing in ' + path);
  for (const script of source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (!script[1].includes('src='))
      hashes.add("'sha256-" + createHash('sha256').update(script[2]).digest('base64') + "'");
  }
  for (const [, url] of source.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    if (!url.startsWith(base)) continue;
    const route = url.slice(base.length).split(/[?#]/)[0];
    if (!urls.has(route) && !urls.has(route + 'index.html'))
      throw Error('Missing ' + url + ' referenced by ' + path);
  }
}
for (const row of catalog.layouts) {
  if (!urls.has(row.route + 'index.html')) throw Error('Missing layout ' + row.route);
  const img = await readFile(join(generated, row.image));
  if (
    digest(img) !== row.previewHash ||
    img.readUInt32BE(16) !== row.width * 2 ||
    img.readUInt32BE(20) !== row.height * 2
  )
    throw Error('Preview mismatch ' + row.key);
}
for (const file of catalog.files) {
  const data = await readFile(join(generated, file.path));
  if (digest(data) !== file.sha256 || data.length !== file.bytes)
    throw Error('Download mismatch ' + file.path);
}
const browserFiles = files.filter((path) => path.startsWith('_astro/') && path.endsWith('.js'));
let shell = 0;
for (const path of browserFiles) shell += gzipSync(await readFile(join(dist, path))).length;
const clock = gzipSync(
  await readFile(join(generated, catalog.categories.find((c) => c.key === 'clock').engine)),
).length;
if (shell > 75 * 1024 || shell + clock > 200 * 1024) throw Error('JavaScript exceeds preview budgets');
await writeFile(
  join(dist, '_headers'),
  `/*
  X-Robots-Tag: noindex, nofollow
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Content-Security-Policy: default-src 'self'; script-src 'self' ${[...hashes].sort().join(' ')}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'
`,
);
console.log(validSummary());
function validSummary() {
  return `Audited ${html.length} routes, ${catalog.layouts.length} previews and ${catalog.files.length} downloads. Gzip shell upper bound ${(shell / 1024).toFixed(1)} KiB, shell plus Clock ${((shell + clock) / 1024).toFixed(1)} KiB.`;
}
