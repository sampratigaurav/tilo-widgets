const { configure, layouts, palettes, metrics, presets, reference, original } = require('./config');
const { composition, icons } = require('./face');
const { viewModel } = require('./provider');
const { demo } = require('./demo');

const form = document.getElementById('controls');
const preview = document.getElementById('preview');
const output = document.getElementById('output');
const status = document.getElementById('status');
const pretty = key => String(key).split('-').map(word => word[0].toUpperCase()+word.slice(1)).join(' ');
const fields = {};
const ranges = { density:[0,100,1], glow:[0,100,5], brightness:[20,100,5], roundness:[0,50,5] };
const flags = {
  publicOnly:'Public REST only', includePrivate:'Allow explicitly selected private repositories',
  extendedHistory:'Extended streak history', pureDisplay:'Pure artwork', showHeader:'Header', showFooter:'Footer',
  showUsername:'Username label', showTotalContributions:'Total contributions', highlightToday:'Highlight today',
  showToday:'Show today', showInactivePixels:'Inactive cells', showMonthLabels:'Month labels',
  showIntensityLegend:'Intensity legend', showFutureDates:'Future cells', showDataFreshness:'Data freshness',
  showLongestStreak:'Longest streak', showExtraStreak:'Extra streak summary', showAnnualTotal:'Annual total summary', showLowerBoundIndicator:'Streak lower bound',
  allowUnfinishedCurrentDay:'Allow today pending', partialSegments:'Partial chart segments',
  reduceDenseGridGlow:'Reduce dense-grid glow', showLanguage:'Repo language', showStars:'Repo stars',
  showForks:'Repo forks', showOpenIssues:'Repo open issues', showPublicRepositories:'Public repo metric',
  showFollowers:'Follower metric', showFollowing:'Following metric', goalEnabled:'Calendar-year goal',
};
function field(key,title,type,choices=[]) {
  const wrap = document.createElement('label');
  const caption = document.createElement('span');
  caption.textContent = title;
  caption.id = 'label-'+key;
  const el = document.createElement(type === 'select' ? 'select' : 'input');
  el.setAttribute('aria-labelledby',caption.id);
  if (type === 'select') for (const c of choices) el.add(new Option(pretty(c),c));
  else el.type = type;
  if (ranges[key]) [el.min,el.max,el.step] = ranges[key];
  if (type === 'checkbox') wrap.className = 'toggle';
  wrap.append(type === 'checkbox' ? el : caption,type === 'checkbox' ? caption : el);
  form.append(wrap);
  fields[key] = {el,wrap,caption,title};
}
for (const [key,title,options] of [
  ['layout','Layout',Object.keys(layouts)],['palette','LED palette',Object.keys(palettes)],
  ['preset','Illumination',Object.keys(presets)],['period','Calendar period',['trailing-365-days','calendar-year']],
  ['periodDays','Chart days',[7,14,30]],['weekStart','Week starts',['sunday','monday']],
  ['intensityMode','Activity levels',['github-relative','fixed','binary']],
  ['repositorySort','Repository order',['manual','stars','updated']],
  ['minimumDigits','Minimum counter digits',[1,2]],
]) field(key,title,'select',options);
for (const [key,title] of [['username','GitHub username'],['accountId','Keychain account ID'],
  ['repoList','Repositories (comma-separated)'],['featuredRepository','Featured repository'],
  ['thresholds','Fixed thresholds'],['year','Calendar year'],['annualGoal','Contribution goal']]) field(key,title,'text');
for (const key of Object.keys(ranges)) field(key,key === 'density' ? 'Preview activity density' : pretty(key),'range');
for (const [key,title] of Object.entries(flags)) field(key,title,'checkbox');
for (let i=0;i<4;i++) field('module'+i,'Metric '+(i+1),'select',Object.keys(metrics));

const el = key => fields[key].el;
function set(key,value) {
  if (el(key).type === 'checkbox') el(key).checked = Boolean(value);
  else el(key).value = value ?? '';
}
function defaults(layout,reset) {
  const cfg = configure(layout);
  for (const [key,value] of Object.entries(cfg)) {
    if (!(key in fields)) continue;
    if (!reset && ['username','accountId','featuredRepository'].includes(key)) continue;
    set(key,ranges[key] ? Math.round(value*100) : value);
  }
  set('thresholds',cfg.fixedThresholds.join(','));
  set('goalEnabled',false);
  set('annualGoal',cfg.goal.annual);
  cfg.modules.forEach((value,i)=>set('module'+i,value));
  if (reset) { set('density',60); set('repoList',''); }
}
function paint(canvas, options, model) {
  const [w, h] = reference[options.family];
  const density = 3;
  canvas.width = w * density;
  canvas.height = h * density;
  canvas.style.aspectRatio = w + ' / ' + h;
  canvas.setAttribute('aria-label', pretty(options.layout) + ' GitHub preview');
  const context = canvas.getContext('2d');
  context.scale(density, density);
  context.fillStyle = original.background;
  context.fillRect(0, 0, w, h);
  for (const item of composition(options, model, w, h, density)) {
    context.fillStyle = item.color;
    context.globalAlpha = item.type === 'rect' ? item.alpha : 1;
    if (item.type === 'rect') {
      context.beginPath();
      context.roundRect(item.x, item.y, item.w, item.h, Math.min(item.radius, item.w / 2, item.h / 2));
      context.fill();
    } else {
      context.font = item.size + 'px ui-monospace, monospace';
      context.textAlign = item.align;
      context.textBaseline = 'top';
      const shift = item.align === 'center' ? item.w / 2 : item.align === 'right' ? item.w : 0;
      context.fillText(item.text, item.x + shift, item.y + item.size * 0.13, item.w);
    }
  }
}


function update() {
  const cfg = {};
  for (const [key,{el}] of Object.entries(fields)) {
    if (['density','repoList','thresholds','goalEnabled','annualGoal'].includes(key) || key.startsWith('module')) continue;
    cfg[key] = el.type === 'checkbox' ? el.checked :
      ranges[key] ? Number(el.value)/100 :
      ['year','periodDays','minimumDigits'].includes(key) ? Number(el.value) || null : el.value.trim();
  }
  cfg.repositories = el('repoList').value.split(',').map(value=>value.trim()).filter(Boolean);
  cfg.fixedThresholds = el('thresholds').value.split(',').map(Number);
  cfg.modules = Array.from({length:4},(_,i)=>el('module'+i).value);
  cfg.goals = {enabled:el('goalEnabled').checked,annualContributions:Number(el('annualGoal').value)};
  const o = configure(cfg);
  const spec = layouts[o.layout];
  const is = (...names)=>names.includes(o.layout);
  const repo = !!spec.repositories;
  const show = {
    repoList:repo, repositorySort:is('repository-hub'), featuredRepository:is('command-center'),
    includePrivate:repo || is('command-center'), username:!repo, showUsername:!repo,
    period:!repo && !is('chronicle','pulse','signal'), year:!repo && o.period === 'calendar-year',
    periodDays:is('pulse'), weekStart:is('commit','observatory'), intensityMode:!repo,
    thresholds:!repo && o.intensityMode === 'fixed', pureDisplay:!!spec.pure,
    showStars:repo, showForks:repo, showOpenIssues:repo, showLanguage:repo,
    showMonthLabels:is('commit','observatory','chronicle'), showIntensityLegend:is('commit','chronicle'),
    extendedHistory:is('streak','discipline'), showExtraStreak:is('chronicle','atlas'), showAnnualTotal:is('discipline'), minimumDigits:is('signal'),
    annualGoal:!!spec.goal && o.goal.enabled, goalEnabled:!!spec.goal,
    showPublicRepositories:!!spec.profile, showFollowers:!!spec.profile, showFollowing:!!spec.profile,
    allowUnfinishedCurrentDay:is('streak','discipline','observatory','command-center','terminal-core'),
    showLongestStreak:is('streak','discipline','observatory','command-center','terminal-core'),
    showLowerBoundIndicator:is('streak','discipline','observatory','command-center','terminal-core'),
    partialSegments:is('pulse','signal','command-center'), showFutureDates:!repo && o.period === 'calendar-year',
  };
  for (let i=0;i<4;i++) show['module'+i]=!!spec.profile;
  for (const [key,value] of Object.entries(show)) fields[key].wrap.hidden = !value;
  for (const key of Object.keys(ranges)) fields[key].caption.textContent = fields[key].title+' · '+el(key).value+'%';
  preview.style.setProperty('--display-width',o.family === 'large' ? '350px' : '470px');
  paint(preview,o,viewModel(demo(o,Number(el('density').value)),o));
  // Export the validated configuration only. Simulation and credentials have no export fields.
  output.value = JSON.stringify({...cfg,username:o.username,accountId:o.accountId,repositories:o.repositories,
    featuredRepository:o.featuredRepository,fixedThresholds:o.fixedThresholds,modules:o.modules});
  status.textContent = '';
}
function reset() { defaults('commit',true); update(); }
form.addEventListener('submit',event=>event.preventDefault());
form.addEventListener('input',event=>{
  if (event.target === el('layout')) defaults(el('layout').value,false);
  if (event.target === el('preset')) {
    const p = presets[el('preset').value]; set('glow',p.glow*100); set('brightness',p.brightness*100);
  }
  update();
});
document.getElementById('reset').addEventListener('click',reset);
document.getElementById('copy').addEventListener('click',async()=>{
  try { await navigator.clipboard.writeText(output.value); status.textContent = 'Copied'; }
  catch { output.select(); status.textContent = document.execCommand('copy') ? 'Copied' : 'Configuration selected'; }
});
for (const [layout,spec] of Object.entries(layouts)) {
  const figure = document.createElement('figure');
  const canvas = document.createElement('canvas');
  const cap = document.createElement('figcaption');
  cap.textContent = pretty(layout);
  canvas.style.setProperty('--card-width',spec.family === 'large' ? '220px' : '100%');
  const o = configure(layout);
  paint(canvas,o,viewModel(demo(o),o));
  figure.append(canvas,cap);
  document.getElementById('gallery').append(figure);
}
for (const [name,bitmap] of Object.entries(icons)) {
  const figure = document.createElement('figure');
  const canvas = document.createElement('canvas');
  const cap = document.createElement('figcaption');
  cap.textContent = pretty(name);
  canvas.width = canvas.height = 108;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',cap.textContent);
  const ctx = canvas.getContext('2d');
  bitmap.forEach((row,r)=>Array.from(row).forEach((char,c)=>{
    ctx.fillStyle = char === '1' ? original.white : original.inactive;
    ctx.fillRect(9+c*10,9+r*10,8,8);
  }));
  figure.append(canvas,cap);
  document.getElementById('icons').append(figure);
}
reset();
