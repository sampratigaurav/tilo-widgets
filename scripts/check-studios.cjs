const { execFile } = require('node:child_process');
const { mkdtemp, readFile, rm, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { promisify } = require('node:util');
const entries = require('./original-entries.cjs');

const run = promisify(execFile);
const chrome = process.env.CHROME_BIN || (process.platform === 'darwin' ?
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');

const probe = `<script>
  const canvas = document.querySelector('canvas#preview');
  const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
  const hasDrawing = pixels.some((value, i) => i % 4 !== 3 && value !== pixels[i % 4]);
  const configuration = JSON.parse(document.querySelector('#output').value);
  if (hasDrawing && configuration && typeof configuration === 'object') {
    document.documentElement.dataset.studioSmoke = 'passed';
  }
</script>`;

async function main() {
  const temporary = await mkdtemp(join(tmpdir(), 'tilo-studios-'));
  try {
    const failures = [];
    for (const { category, studio } of entries) {
      try {
        const source = await readFile(resolve(__dirname, '..', studio), 'utf8');
        const page = join(temporary, category + '.html');
        await writeFile(page, source.replace('</body>', () => probe + '</body>'));
        const { stdout } = await run(chrome, [
          '--headless', '--disable-background-networking', '--no-first-run', '--no-default-browser-check',
          '--host-resolver-rules=MAP * ~NOTFOUND', '--user-data-dir=' + join(temporary, 'profile'),
          '--dump-dom', pathToFileURL(page).href,
        ], { timeout: 20000, maxBuffer: 2 * 1024 * 1024 });
        if (!stdout.includes('data-studio-smoke="passed"')) throw new Error('Preview or parameter JSON did not render.');
        console.log(category + ' Studio passed');
      } catch (error) {
        failures.push(category + ': ' + (error.code || error.message));
      }
    }
    if (failures.length) throw new Error(failures.join('\n'));
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
