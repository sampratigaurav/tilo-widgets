import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const file = (path) => new URL(path, import.meta.url);
const catalog = JSON.parse(await readFile(file('../.generated/catalog.json'), 'utf8'));
const pinned = JSON.parse(await readFile(file('../../test/fixtures/original-layouts.json'), 'utf8'));
test('P0 catalog preserves all scoped keys, families, defaults and preview dimensions', async () => {
  assert.equal(catalog.categories.length, 10);
  assert.equal(catalog.layouts.length, 159);
  assert.equal(new Set(catalog.layouts.map((row) => row.route)).size, 159);
  for (const r of catalog.layouts) {
    assert.deepEqual(
      [r.id, r.family],
      [pinned[r.category].entries[r.layout].id, pinned[r.category].entries[r.layout].family],
    );
    const bytes = await readFile(file('../public/generated/' + r.image));
    assert.equal(bytes.readUInt32BE(16), r.width * 2);
    assert.equal(bytes.readUInt32BE(20), r.height * 2);
  }
  for (const c of catalog.categories) assert.deepEqual(c.defaults, pinned[c.key].defaults);
});
test('verified candidate downloads match root bytes and hashes', async () => {
  assert.equal(catalog.files.length, 20);
  for (const { path, sha256 } of catalog.files) {
    const data = await readFile(file('../public/generated/' + path));
    const root = await readFile(file('../../dist/' + path.split('/').at(-1)));
    assert.deepEqual(data, root);
    assert.equal(createHash('sha256').update(data).digest('hex'), sha256);
  }
});
