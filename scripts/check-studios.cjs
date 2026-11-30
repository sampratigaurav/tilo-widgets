const { execFile } = require('node:child_process');
const { mkdtemp, readFile, rm, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { promisify } = require('node:util');
const entries = require('./original-entries.cjs');
const themed = process.argv.includes('--themes');
const {injectTheme,fixtureDefinition} = require('./fixtures/theme-fixture.cjs');
const {definition} = require('../src/themes/original');
const {createRegistry} = require('../src/themes/registry');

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

const themeProbe = `<script>
  (() => {
    const select = document.querySelector('#studio-theme');
    const layout = document.querySelector('[aria-labelledby="label-layout"]');
    const preview = document.querySelector('#preview');
    const json = () => JSON.parse(document.querySelector('#output').value);
    const require = (condition, label) => { if (!condition) throw Error(label); };
    const choose = (control, value) => {
      control.value = value;
      control.dispatchEvent(new Event('input',{bubbles:true}));
    };
    const pixel = () => Array.from(preview.getContext('2d').getImageData(0,0,1,1).data).join(',');
    require(!Object.hasOwn(json(),'theme'),'legacy output shape');
    require(select.options.length === 2, 'catalog choices');
    const originalLayout = layout.value;
    const original = preview.toDataURL();
    choose(select, 'original');
    require(json().theme === 'original' && preview.toDataURL() === original, 'explicit Original parity');
    choose(select, 'stage4b-fixture-only');
    require(layout.value === originalLayout && json().theme === 'stage4b-fixture-only', 'theme selection');
    require(pixel() === '18,24,43,255' && preview.toDataURL() !== original, 'theme repaint');
    require(json().glow === .32 && json().brightness === .8 && json().roundness === .2,'new preset and geometry defaults');
    const glow = document.querySelector('[aria-labelledby="label-glow"]');
    const edit = +glow.max>1 ? '41' : '.41';
    choose(glow, edit);
    choose(select, 'original');
    choose(select, 'stage4b-fixture-only');
    require(json().glow === .41,'explicit slider survives theme change');
    const other = [...layout.options].find(option => option.value !== originalLayout);
    choose(layout,other.value);
    require(json().layout === other.value && pixel() === '18,24,43,255', 'layout change keeps theme');
    const output = json();
    require(!['tokens','typography','components','credential','token','milestones','phaseDefinitions','birthDate','title','message','personalMessage'].some(key => Object.hasOwn(output,key)),'public output leaks');
    document.documentElement.dataset.themeParameter=encodeURIComponent(JSON.stringify(output));
    choose(select,'unknown-id');
    require(json().theme === 'original' && pixel() === '0,0,0,255', 'invalid theme recovery');
    document.getElementById('reset').click();
    require(!Object.hasOwn(json(),'theme') && layout.value===originalLayout,'reset returns legacy defaults');
    require(!window.studioError,'browser script error');
    document.documentElement.dataset.themeSmoke='passed';
  })();
</script>`;

async function main() {
  const temporary = await mkdtemp(join(tmpdir(), 'tilo-studios-'));
  try {
    const failures = [];
    for (const { category, studio } of entries) {
      try {
        let source = await readFile(resolve(__dirname, '..', studio), 'utf8');
        if (themed) source = injectTheme(source).replace('<head>', '<head><script>addEventListener("error", () => { window.studioError = true; }); console.error = () => { window.studioError = true; };</script>');
        const page = join(temporary, category + '.html');
        await writeFile(page, source.replace('</body>', () => probe + (themed ? themeProbe : '') + '</body>'));
        const { stdout } = await run(chrome, [
          '--headless', '--disable-background-networking', '--no-first-run', '--no-default-browser-check',
          '--host-resolver-rules=MAP * ~NOTFOUND', '--user-data-dir=' + join(temporary, 'profile'),
          '--dump-dom', pathToFileURL(page).href,
        ], { timeout: 20000, maxBuffer: 2 * 1024 * 1024 });
        if (!stdout.includes('data-studio-smoke="passed"')) throw new Error('Preview or parameter JSON did not render.');
        if (themed) {
          if (!stdout.includes('data-theme-smoke="passed"')) throw new Error('Theme interaction failed.');
          const encoded = stdout.match(/data-theme-parameter="([^"]+)"/)?.[1];
          const parameter = JSON.parse(decodeURIComponent(encoded));
          const catalog = createRegistry([definition,fixtureDefinition(definition)]);
          const {configure} = require('../src/widgets/' + category + '/config');
          const config = ['calendar','life','countdown'].includes(category) ?
            configure(parameter,undefined,undefined,catalog) : configure(parameter,undefined,catalog);
          if (config.themeId !== parameter.theme || config.layout !== parameter.layout) throw new Error('Theme JSON round trip failed.');
        }
        console.log(category + ' Studio passed' + (themed ? ' (theme interactions and JSON round trip)' : ''));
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
