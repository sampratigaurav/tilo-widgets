import catalog from '../../.generated/catalog.json';
export { catalog };
export type Layout = (typeof catalog.layouts)[number];
export type Category = (typeof catalog.categories)[number];
export const base = import.meta.env.BASE_URL.replace(/\/$/, '') + '/';
export const link = (path = '') => base + path.replace(/^\//, '');
export const asset = (path: string) => link('generated/' + path);
export const human = (key: string) =>
  key
    .split('-')
    .map((word) => word[0]?.toUpperCase() + word.slice(1))
    .join(' ');
export const find = (category: string, layout: string) =>
  catalog.layouts.find((x) => x.category === category && x.layout === layout);
export const categoryFor = (key: string) => catalog.categories.find((x) => x.key === key)!;
export const studio = (row: Layout) =>
  link(
    'studio/?' +
      new URLSearchParams({
        category: row.category,
        family: row.family,
        layout: row.layout,
        theme: 'original',
      }),
  );
export const install = (row: Layout) =>
  link(row.guide + '?' + new URLSearchParams({ layout: row.layout, family: row.family }));
export const collections = [
  {
    key: 'original',
    name: 'Original',
    line: 'Precision. Pixels. Personality.',
    body: 'A monochrome canvas, expressive LED colors, and familiar information at a glance.',
    sample: '09:41',
  },
  {
    key: 'cute',
    name: 'Cute',
    line: 'Lovely little moments.',
    body: 'Soft colors and playful details for the little things you look at every day.',
    sample: '24 ♡',
  },
  {
    key: 'retro',
    name: 'Retro',
    line: 'Nostalgia, reimagined.',
    body: 'Familiar electronic displays and warm, understated colors.',
    sample: '09:41',
  },
  {
    key: 'terminal',
    name: 'Terminal',
    line: 'For the love of code.',
    body: 'Crisp prompts, monospace rhythms and a phosphor-inspired palette.',
    sample: '> READY',
  },
  {
    key: 'minimal',
    name: 'Minimal',
    line: 'Less, but better.',
    body: 'Quiet composition, generous space and only the information you need.',
    sample: '24',
  },
];
export const info = [
  { path: 'docs', title: 'Documentation', description: 'Find a guide for every Tilo widget.' },
  {
    path: 'faq',
    title: 'Frequently asked questions',
    description: 'What you need to get started with Tilo.',
  },
  { path: 'troubleshooting', title: 'Troubleshooting', description: 'Get your widget working again.' },
  {
    path: 'changelog',
    title: 'Changelog',
    description: 'Verified changes to Tilo, with release status.',
  },
  {
    path: 'privacy',
    title: 'Privacy',
    description: 'How Tilo handles website settings and device data.',
  },
  {
    path: 'licenses',
    title: 'Licenses and third-party notices',
    description: 'Attributions and the current release licensing status.',
  },
];
export const faq = [
  [
    'What do I need to use Tilo?',
    'An iPhone and the Scriptable app. Download the category script and add a Scriptable widget in the matching size.',
  ],
  [
    'Do I need an account or subscription?',
    'Tilo Studio and the widget collection are designed to be free and account-free. Some GitHub features require your own GitHub account inside Scriptable.',
  ],
  [
    'Are these previews live?',
    'The website uses fixed sample data. Live information is read by the installed widget, where supported.',
  ],
  [
    'Why does the clock update late?',
    'iOS decides when to run Home Screen widgets. A requested refresh time is an earliest request, and timing can vary.',
  ],
  [
    'Can I install Cute, Retro, Terminal or Minimal?',
    'Those collections are coming soon. Original is the only implemented widget collection.',
  ],
  [
    'What is the difference between the script and its settings?',
    'The script runs the widget in Scriptable. Settings choose your layout and appearance and belong in the Parameter field.',
  ],
];
