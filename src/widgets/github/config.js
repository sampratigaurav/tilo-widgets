const { resolveTheme } = require('../../themes/resolver');
const { owns: hasTheme } = require('../../themes/contract');
const { original, editions, presets } = require('../../themes/original');

const layouts = {
  commit: { id: 'TG-M01', family: 'medium', pure: true },
  streak: { id: 'TG-M02', family: 'medium' },
  pulse: { id: 'TG-M03', family: 'medium' },
  'terminal-core': { id: 'TG-M04', family: 'medium', profile: true },
  'orbit-code': { id: 'TG-M05', family: 'medium', pure: true },
  repository: { id: 'TG-M06', family: 'medium', repositories: 1 },
  signal: { id: 'TG-M08', family: 'medium' },
  observatory: { id: 'TG-L01', family: 'large', profile: true, goal: true },
  chronicle: { id: 'TG-L02', family: 'large', pure: true, period: 'calendar-year' },
  'command-center': { id: 'TG-L03', family: 'large', profile: true, goal: true },
  atlas: { id: 'TG-L04', family: 'large', pure: true },
  'repository-hub': { id: 'TG-L05', family: 'large', repositories: 3 },
  discipline: { id: 'TG-L06', family: 'large' },
};
const palettes = {
  white: ['#1B1B1B','#414141','#777777','#B5B5B5','#FFFFFF'],
  lavender: ['#1B1B1B','#393247','#6A598B','#9C89CE','#C7B5FF'],
  'ice-blue': ['#1B1B1B','#293D52','#597EAA','#8EB7DF','#BEDCFF'],
  phosphor: ['#1B1B1B','#20442A','#347743','#50B86C','#74FF98'],
  amber: ['#1B1B1B','#4B3421','#8D5B2C','#C88840','#FFB45E'],
  crimson: ['#1B1B1B','#4A2929','#873D3D','#C65252','#FF7373'],
};
const metrics = {
  'annual-contributions': 'CONTRIBUTIONS',
  'public-repositories': 'PUBLIC REPOS',
  followers: 'FOLLOWERS', following: 'FOLLOWING',
  'current-streak': 'CURRENT STREAK', 'longest-streak': 'LONGEST STREAK',
  today: 'TODAY', 'active-days': 'ACTIVE DAYS', 'active-rate': 'ACTIVE-DAY RATE',
};
const defaults = { medium: 'commit', large: 'observatory' };
const reference = { medium: [338,158], large: [338,354] };
const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const object = val => val && typeof val === 'object' && !Array.isArray(val) ? val : {};
const login = text => typeof text === 'string' && /^[a-z\d](?:[a-z\d-]{0,38})$/i.test(text) ? text : '';
const repository = text => typeof text === 'string' && /^[a-z\d][a-z\d-]{0,38}\/[a-z\d_.-]{1,100}$/i.test(text) &&
  !['.', '..'].includes(text.split('/')[1]) ? text : '';

function configure(input, family, catalog) {
  let raw = input;
  if (typeof raw === 'string') {
    const text = raw.trim();
    if (own(layouts, text)) raw = { layout: text };
    else { try { raw = JSON.parse(text); } catch { raw = {}; } }
  }
  raw = object(raw);
  const theme = resolveTheme(hasTheme(raw, 'theme') ? raw.theme : undefined, catalog);
  const { editions, presets, tokens } = theme;
  const account = object(raw.account);
  const appearance = object(raw.appearance);
  const cal = object(raw.calendar);
  const content = object(raw.content);
  const repos = object(raw.repositories);
  const goal = object(raw.goals);
  const opt = { ...appearance, ...object(raw.matrix), ...cal, ...object(raw.streak),
    ...object(raw.activityChart), ...object(raw.profile), ...content, ...raw };
  const selected = typeof raw.layout === 'string' ? raw.layout : object(raw.layout).selected;
  family = own(defaults, family) ? family : own(layouts, selected) ? layouts[selected].family : 'medium';
  const layout = own(layouts, selected) && layouts[selected].family === family ? selected : defaults[family];
  const spec = layouts[layout];
  const palette = own(palettes, opt.palette) ? opt.palette : 'white';
  const preset = own(presets, opt.preset) ? opt.preset : 'soft-glow';
  const pick = (v, choices, fallback) => choices.includes(v) ? v : fallback;
  const clamp = (v, fallback, min, max) => Number.isFinite(v) ? Math.min(max, Math.max(min,v)) : fallback;
  const show = (key, fallback = true) => typeof opt[key] === 'boolean' ? opt[key] : fallback;
  const normalizeSelection = list => Array.isArray(list) ? Array.from(new Set(list.map(repository).filter(Boolean).map(x => x.toLowerCase()))) : [];
  const selectedRepos = normalizeSelection(Array.isArray(raw.repositories) ? raw.repositories : repos.selected);
  const defaultModules = layout === 'observatory' ? ['current-streak','longest-streak','public-repositories','followers'] :
    layout === 'command-center' ? ['annual-contributions','public-repositories','followers','current-streak'] :
      ['annual-contributions','public-repositories','followers','following'];
  const candidates = Array.isArray(raw.modules) ? raw.modules.filter(key => own(metrics,key)) : [];
  const modules = Array.from(new Set([...candidates, ...defaultModules])).slice(0,4);
  const thresholds = opt.fixedThresholds;
  return {themeId:theme.id,theme,
    layout, family, palette, preset, color: editions[palette], referenceSize: reference[family],
    accountId: login(raw.accountId ?? account.id) || 'default',
    username: login(raw.username ?? account.username), demo: raw.demo === true,
    publicOnly: account.authentication === 'public' || raw.publicOnly === true,
    includePrivate: account.requestPrivateRepositoryAccess === true || raw.includePrivate === true,
    repositories: selectedRepos.slice(0, spec.repositories || 3),
    repositorySort: pick(raw.repositorySort ?? repos.sortOrder, ['manual','stars','updated'], 'manual'),
    featuredRepository: repository(raw.featuredRepository),
    period: layout === 'chronicle' ? 'calendar-year' : pick(opt.period, ['trailing-365-days','calendar-year'], spec.period || 'trailing-365-days'),
    year: Number.isInteger(raw.year ?? object(raw.chronicle).year) ? clamp(raw.year ?? raw.chronicle.year, null, 2008, 9999) : null,
    periodDays: pick(opt.periodDays, [7,14,30], 14),
    extendedHistory: raw.extendedHistory === true,
    weekStart: pick(opt.weekStart, ['sunday','monday'], 'sunday'),
    intensityMode: pick(opt.intensityMode, ['github-relative','fixed','binary'], 'github-relative'),
    fixedThresholds: Array.isArray(thresholds) && thresholds.length === 4 && thresholds[0] === 1 &&
      thresholds.every((p,i) => Number.isSafeInteger(p) && (i === 0 || p > thresholds[i-1])) ? thresholds : [1,4,7,10],
    glow: clamp(opt.glow ?? opt.glowIntensity, presets[preset].glow, 0, 1),
    brightness: clamp(opt.brightness, presets[preset].brightness, 0.2, 1),
    roundness: clamp(opt.roundness ?? opt.cornerRadiusRatio, tokens.roundness, 0, 0.5),
    minimumDigits: pick(opt.minimumDigits, [1,2], 2),
    pureDisplay: !!spec.pure && show('pureDisplay', false),
    showHeader: show('showHeader'), showFooter: show('showFooter'), showUsername: show('showUsername'),
    showTotalContributions: show('showTotalContributions'), highlightToday: show('highlightToday'),
    showToday: show('showToday'), showInactivePixels: show('showInactivePixels'),
    showMonthLabels: show('showMonthLabels'), showIntensityLegend: show('showIntensityLegend'),
    showFutureDates: show('showFutureDates'), showDataFreshness: show('showDataFreshness', show('showLastUpdated')),
    showLongestStreak: show('showLongestStreak'), showExtraStreak: show('showExtraStreak',false),
    showAnnualTotal: show('showAnnualTotal',false), showLowerBoundIndicator: show('showLowerBoundIndicator'),
    allowUnfinishedCurrentDay: show('allowUnfinishedCurrentDay'), partialSegments: show('partialSegments'),
    reduceDenseGridGlow: show('reduceDenseGridGlow'),
    showLanguage: repos.showLanguage !== false && show('showLanguage'),
    showStars: repos.showStars !== false && show('showStars'), showForks: repos.showForks !== false && show('showForks'),
    showOpenIssues: repos.showOpenIssues !== false && show('showOpenIssues'),
    showPublicRepositories: show('showPublicRepositories'), showFollowers: show('showFollowers'), showFollowing: show('showFollowing'),
    modules, goal: { enabled: !!spec.goal && goal.enabled === true,
      annual: Math.round(clamp(goal.annualContributions, 1500, 1, 100000000)) },
  };
}
module.exports = { configure, layouts, palettes, metrics, reference, original, editions, presets, login, repository };
