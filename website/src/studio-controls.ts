import type { Layout } from './content/site';

export type Value = boolean | number | string;
export type Control = {
  key: string;
  label: string;
  kind: 'toggle' | 'choice' | 'number' | 'text';
  values?: Value[];
  min?: number;
  max?: number;
  step?: number;
  visible?: (r: Layout, p: Record<string, Value>) => boolean;
};
const toggle = (key: string, label: string, visible?: Control['visible']): Control => ({
  key,
  label,
  kind: 'toggle',
  visible,
});
const choices = (
  key: string,
  label: string,
  values: Value[],
  visible?: Control['visible'],
): Control => ({ key, label, kind: 'choice', values, visible });
const number = (
  key: string,
  label: string,
  min: number,
  max: number,
  step: number,
  visible?: Control['visible'],
): Control => ({ key, label, kind: 'number', min, max, step, visible });
const text = (key: string, label: string, visible?: Control['visible']): Control => ({
  key,
  label,
  kind: 'text',
  visible,
});
const layouts =
  (...names: string[]) =>
  (row: Layout) =>
    names.includes(row.layout);
const traversal = ['horizontal', 'vertical', 'serpentine', 'reverse', 'center-out', 'spiral'];
const pure = (r: Layout) =>
  r.capabilities.some((x) => ['pure', 'pureDisplay', 'supportsPureDisplay'].includes(x));
export function appearance(row: Layout): Control[] {
  const edition = ['clock', 'weather', 'year', 'battery'].includes(row.category) ? 'edition' : 'palette';
  return [
    choices(edition, 'LED edition', ['white', 'lavender', 'ice-blue', 'phosphor', 'amber', 'crimson']),
    choices('preset', 'Illumination', ['classic', 'soft-glow', 'neon', 'night']),
    number('glow', 'Glow', 0, 1, 0.01),
    number('brightness', 'Brightness', 0.2, 1, 0.01),
    number('roundness', 'Roundness', 0, 0.5, 0.01),
    toggle(
      row.category === 'life' ? 'showFutureIntervals' : 'showInactivePixels',
      'Show inactive pixels',
    ),
  ];
}
const zone = text('timezone', 'Timezone (for example, Asia/Kolkata)');
const week = choices('weekStart', 'Week starts on', ['monday', 'sunday']);
const traversalControl = (visible?: Control['visible']) =>
  choices('fillDirection', 'Matrix traversal', traversal, visible);
const common = [toggle('showHeader', 'Show header'), toggle('showFooter', 'Show footer')];
const controls: Record<string, Control[]> = {
  clock: [
    choices('format', 'Time format', ['12h', '24h']),
    zone,
    toggle('showDate', 'Show date'),
    toggle('showTimezone', 'Show timezone'),
    toggle('leadingZero', 'Leading zeroes'),
    toggle('showAMPM', 'Show AM or PM', (_r, p) => p.format !== '24h'),
    toggle('showRing', 'Show minute ring', layouts('orbit', 'orbit-mini')),
    choices(
      'orbitMode',
      'Orbit style',
      ['progress', 'position', 'trail'],
      layouts('orbit', 'orbit-mini'),
    ),
    text('secondaryTimezone', 'Second timezone', layouts('dual')),
    toggle('showModuleLabels', 'Show module labels', layouts('modular')),
  ],
  weather: [
    choices('temperature', 'Temperature units', ['C', 'F']),
    choices('colorMode', 'Color mode', ['monochrome', 'custom', 'adaptive', 'instrument']),
    toggle('showLocation', 'Show location', layouts('atmos', 'atmos-mini', 'forecast', 'observatory')),
    toggle(
      'showCondition',
      'Show condition',
      layouts('atmos', 'atmos-mini', 'forecast', 'observatory', 'sky'),
    ),
    toggle('showFeelsLike', 'Show feels-like', layouts('atmos', 'observatory')),
    toggle(
      'showHighLow',
      'Show high and low',
      layouts('atmos', 'atmos-mini', 'forecast', 'observatory'),
    ),
    choices('forecastMode', 'Forecast', ['hourly', 'daily'], layouts('forecast')),
  ],
  year: [
    zone,
    week,
    toggle('showDate', 'Show date'),
    toggle('showTodayMarker', 'Show today marker'),
    toggle('showRemainingDays', 'Show remaining days'),
    toggle('showPercentage', 'Show percentage'),
    toggle('pureDisplay', 'Artwork only'),
  ],
  battery: [
    choices('colorMode', 'Color mode', ['monochrome', 'adaptive', 'custom', 'instrument']),
    toggle('showPercentage', 'Show percentage'),
    toggle('showStatus', 'Show battery status', (r) => r.capabilities.includes('status')),
    choices(
      'fillDirection',
      'Matrix traversal',
      ['horizontal', 'vertical', 'reverse', 'serpentine'],
      layouts('cell', 'cell-mini'),
    ),
    number('low', 'Low threshold', 2, 50, 1),
    number('critical', 'Critical threshold', 1, 49, 1),
    toggle('pureDisplay', 'Artwork only', pure),
  ],
  github: [
    ...common,
    week,
    choices(
      'period',
      'Calendar period',
      ['trailing-365-days', 'calendar-year'],
      layouts('commit', 'observatory', 'atlas'),
    ),
    toggle('showStars', 'Show stars', layouts('repository', 'repository-hub')),
    toggle('showForks', 'Show forks', layouts('repository', 'repository-hub')),
    toggle('showLanguage', 'Show language', layouts('repository', 'repository-hub')),
    choices(
      'repositorySort',
      'Repository sort',
      ['input', 'stars', 'updated'],
      layouts('repository-hub'),
    ),
    toggle('pureDisplay', 'Artwork only', pure),
  ],
  calendar: [
    ...common,
    zone,
    week,
    choices('selectionMode', 'Preview event source', ['none', 'all'], (r) => r.layout !== 'date'),
    choices(
      'eventDetails',
      'Event privacy',
      ['full', 'busy', 'hidden', 'date-only'],
      (r) => r.layout !== 'date',
    ),
    toggle('showEventIndicators', 'Show event indicators'),
    toggle('highlightToday', 'Highlight today'),
  ],
  day: [
    ...common,
    zone,
    choices('mode', 'Time window', ['full-day', 'waking-hours', 'working-hours', 'custom']),
    text('wakeTime', 'Wake time', (_r, p) => p.mode === 'waking-hours'),
    text('bedTime', 'Bedtime', (_r, p) => p.mode === 'waking-hours'),
    text('workStart', 'Work start', (_r, p) => p.mode === 'working-hours'),
    text('workEnd', 'Work end', (_r, p) => p.mode === 'working-hours'),
    text('customStart', 'Window start', (_r, p) => p.mode === 'custom'),
    text('customEnd', 'Window end', (_r, p) => p.mode === 'custom'),
    traversalControl(layouts('continuum', 'grid-144', 'mosaic-mini')),
    toggle('pureDisplay', 'Artwork only', pure),
  ],
  moon: [
    ...common,
    choices(
      'orientation',
      'Lunar orientation',
      ['northern-style', 'southern-style', 'custom'],
      layouts(
        'luna',
        'luna-mini',
        'crescent',
        'halo',
        'orbital',
        'orbit-mini',
        'terminator',
        'eclipse',
        'selene',
        'observatory',
      ),
    ),
    number('rotation', 'Rotation', 0, 360, 1, (_r, p) => p.orientation === 'custom'),
    choices(
      'shadowMode',
      'Shadow',
      ['matrix', 'earthshine', 'hidden'],
      layouts(
        'luna',
        'luna-mini',
        'crescent',
        'halo',
        'orbital',
        'orbit-mini',
        'terminator',
        'eclipse',
        'selene',
        'observatory',
      ),
    ),
    choices(
      'resolution',
      'Disk resolution',
      [11, 15, 21, 31, 33],
      layouts(
        'luna',
        'luna-mini',
        'crescent',
        'halo',
        'orbital',
        'orbit-mini',
        'terminator',
        'eclipse',
        'selene',
        'observatory',
      ),
    ),
    choices(
      'eventTarget',
      'Event target',
      ['new-moon', 'first-quarter', 'full-moon', 'last-quarter'],
      layouts('selene', 'full-moon'),
    ),
    toggle('pureDisplay', 'Artwork only', pure),
  ],
  countdown: [
    ...common,
    choices(
      'direction',
      'Progress direction',
      ['elapsed', 'remaining'],
      layouts('journey', 'orbit', 'orbit-mini', 'mosaic', 'stack', 'atlas', 'momentum'),
    ),
    traversalControl(layouts('journey', 'mosaic')),
    toggle('urgencyEnabled', 'Show urgency', layouts('deadline', 'epoch')),
    toggle('pureDisplay', 'Artwork only', pure),
  ],
  life: [
    ...common,
    toggle('showAge', 'Show age'),
    toggle('showCurrentInterval', 'Show current marker'),
    toggle('showHorizonPercentage', 'Show horizon percentage'),
    choices(
      'densityMode',
      'Calendar density',
      ['auto', 'grouped'],
      layouts('life-calendar', 'months', 'seasons'),
    ),
    traversalControl(layouts('mosaic', 'continuum', 'duality')),
    toggle('pureDisplay', 'Artwork only', pure),
  ],
};
export const categoryControls = (row: Layout) => controls[row.category] ?? [];
export const demoControls: Record<string, Control[]> = {
  weather: [
    choices('icon', 'Sample condition', ['partly', 'sun', 'cloud', 'rain', 'snow', 'storm']),
    number('temperature', 'Sample temperature (°C)', -20, 48, 1),
  ],
  battery: [
    number('level', 'Sample battery (%)', 0, 100, 1),
    choices('state', 'Sample charging state', ['discharging', 'charging', 'full', 'unknown']),
  ],
  github: [number('density', 'Sample contribution density', 0, 100, 1)],
  moon: [number('age', 'Sample lunar age (days)', 0, 29, 0.1)],
  countdown: [number('elapsed', 'Sample journey elapsed (%)', 0, 100, 1)],
  life: [
    number('age', 'Sample age', 0, 150, 1),
    number('horizon', 'Sample visualization range', 1, 150, 1),
  ],
};
export const fallbackDemo: Record<string, Value> = {
  icon: 'partly',
  temperature: 24,
  level: 78,
  state: 'discharging',
  density: 60,
  age: 24,
  elapsed: 56,
  horizon: 90,
};
