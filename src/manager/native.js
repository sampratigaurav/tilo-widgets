const RAW_BASE = 'https://raw.githubusercontent.com/sampratigaurav/tilo-widgets/main/dist/';
const STUDIO_URL = 'https://tilo-widgets.vercel.app/studio/';

const widgets = [
  { name: 'Tilo-Clock', label: 'Clock', summary: '8 dot-matrix clock layouts (Small, Medium)' },
  { name: 'Tilo-Weather', label: 'Weather', summary: '10 weather & solar layouts (Small, Medium)' },
  { name: 'Tilo-Year', label: 'Year', summary: '12 calendar-year layouts (Small, Medium)' },
  { name: 'Tilo-Battery', label: 'Battery', summary: '12 battery & power layouts (Small, Medium)' },
  { name: 'Tilo-GitHub', label: 'GitHub', summary: '13 contribution & repo layouts (Medium, Large)' },
  { name: 'Tilo-Calendar', label: 'Calendar', summary: '18 agenda & schedule layouts (Small–Large)' },
  { name: 'Tilo-Day', label: 'Day', summary: '16 day & waking-window layouts (Small, Medium)' },
  { name: 'Tilo-Moon', label: 'Moon', summary: '16 lunar ephemeris layouts (Small, Medium)' },
  { name: 'Tilo-Countdown', label: 'Countdown', summary: '24 event & milestone layouts (Small–Large)' },
  { name: 'Tilo-Life', label: 'Life', summary: '30 life & horizon layouts (Small–Large)' },
];

function storage() {
  try {
    return FileManager.iCloud();
  } catch {
    return FileManager.local();
  }
}

async function fetchScript(name) {
  const req = new Request(RAW_BASE + name + '.js');
  req.timeoutInterval = 15;
  const code = await req.loadString();
  if (!code || code.length < 100 || !code.includes('Scriptable')) {
    throw new Error('Unexpected response for ' + name);
  }
  return code;
}

async function installOne(fm, item) {
  const code = await fetchScript(item.name);
  const path = fm.joinPath(fm.documentsDirectory(), item.name + '.js');
  fm.writeString(path, code);
  return path;
}

async function notify(title, message) {
  const alert = new Alert();
  alert.title = title;
  alert.message = message;
  alert.addAction('OK');
  await alert.presentAlert();
}

async function run() {
  const fm = storage();
  const dir = fm.documentsDirectory();
  const isInstalled = item => fm.fileExists(fm.joinPath(dir, item.name + '.js'));

  const table = new UITable();
  table.showSeparators = true;

  function renderRows() {
    table.removeAllRows();

    const allRow = new UITableRow();
    allRow.isHeader = true;
    allRow.height = 56;
    const allTitle = allRow.addText('Install / Update All Tilo Widgets', 'Downloads all 10 Original scripts from GitHub');
    allTitle.titleColor = new Color('#C7B5FF');
    allRow.dismissOnSelect = false;
    allRow.onSelect = async () => {
      const ok = [];
      const failed = [];
      for (const item of widgets) {
        try {
          await installOne(fm, item);
          ok.push(item.label);
        } catch {
          failed.push(item.label);
        }
      }
      renderRows();
      table.reload();
      await notify(
        failed.length ? 'Updated with errors' : 'All Tilo Widgets Ready',
        'Installed/updated: ' + ok.length + '/10' + (failed.length ? '\nFailed: ' + failed.join(', ') : '')
      );
    };
    table.addRow(allRow);

    const studioRow = new UITableRow();
    studioRow.height = 48;
    studioRow.addText('Open Tilo Studio', STUDIO_URL);
    studioRow.dismissOnSelect = false;
    studioRow.onSelect = () => Safari.open(STUDIO_URL);
    table.addRow(studioRow);

    for (const item of widgets) {
      const row = new UITableRow();
      row.height = 54;
      const installed = isInstalled(item);
      const cell = row.addText(
        item.name + (installed ? '  ✓' : ''),
        (installed ? 'Installed · Tap to update — ' : 'Not installed · Tap to install — ') + item.summary
      );
      cell.subtitleColor = new Color('#888888');
      row.dismissOnSelect = false;
      row.onSelect = async () => {
        try {
          await installOne(fm, item);
          renderRows();
          table.reload();
          await notify(item.name + ' ready', 'Saved to Scriptable. Add a Scriptable widget and select ' + item.name + '.');
        } catch (error) {
          await notify('Install failed', String(error && error.message ? error.message : error));
        }
      };
      table.addRow(row);
    }
  }

  renderRows();
  await table.present(false);
}

module.exports = { widgets, RAW_BASE, STUDIO_URL, installOne, run };
