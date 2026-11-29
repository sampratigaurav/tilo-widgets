const { configure,layouts,reference,original,editions,presets,metricNames } = require('./config');
const { clock,modelFor } = require('./engine');
const { demo } = require('./demo');
const { render } = require('./face');
const { icons } = require('./icons');

const form=document.getElementById('controls'), preview=document.getElementById('preview');
const output=document.getElementById('output'), status=document.getElementById('status');
const fields={};
const pretty=key=>String(key).split('-').map(s=>s[0].toUpperCase()+s.slice(1)).join(' ');
const dials={glow:[0,100,5],brightness:[20,100,5],roundness:[0,50,5],eventDensity:[0,3,1]};
const flags={
  showLeadingZeros:'Leading zero',showWeekNumbers:'ISO week numbers',highlightToday:'Highlight today',
  showAdjacentMonthDates:'Adjacent dates',showEventIndicators:'Event markers',includeAllDay:'Include all-day events',
  separateAllDayEvents:'Separate all-day events',preferOngoingEvent:'Prefer ongoing event',
  showOverflowIndicator:'Overflow count',excludeFreeEventsFromOccupancy:'Exclude free events from occupancy',
  excludeAllDayFromOccupancy:'Exclude all-day events from occupancy',showCurrentTimeMarker:'Current-time marker',
  showContinuationIndicators:'Continuation marks',adaptiveUnits:'Adaptive countdown units',showDateLabels:'Orbit date labels',
  showEventRing:'Orbit event ring',showNextEvent:'Upcoming event section',pureDisplay:'Pure artwork',
  showInactivePixels:'Inactive pixels',showHeader:'Header',showFooter:'Footer',showYear:'Year',showWeekday:'Weekday',
};
function field(key,title,type,choices=[]){
  const l=document.createElement('label'), caption=document.createElement('span');
  const el=document.createElement(type==='select'?'select':'input');
  caption.textContent=title;caption.id='label-'+key;
  el.setAttribute('aria-labelledby',caption.id);
  if(type==='select')for(const c of choices)el.add(new Option(pretty(c),c));
  else el.type=type;
  if(dials[key])[el.min,el.max,el.step]=dials[key];
  if(type==='checkbox')l.className='toggle';
  l.append(type==='checkbox'?el:caption,type==='checkbox'?caption:el);
  form.append(l);
  fields[key]={el,caption,l,title};
}
for(const [key,label,values] of [
  ['layout','Layout',Object.keys(layouts)],['palette','LED edition',Object.keys(editions)],['preset','Illumination',Object.keys(presets)],
  ['weekStart','Week starts',['sunday','monday']],['timeFormat','Time format',['24h','12h']],
  ['progressMode','Month progress',['calendar-date','continuous']],['densityMode','Density display',['progress','event-count','occupied-duration','binary']],
  ['eventDetails','Event privacy',['busy','hidden','full','date-only']],['selectionMode','Calendar source',['inherit','none','all','selected']],
  ['completedEvents','Completed events',['hide','dim','show']],['eventColorMode','Event colors',['tilo','native']],
  ['intervalMinutes','Occupancy interval',[30,60]],['countdownPrecision','Countdown precision',['minutes','seconds']],
  ['weekendStyle','Weekend style',['standard','dim']],['startHour','Working hours start',Array.from({length:24},(_,i)=>i)],
  ['endHour','Working hours end',Array.from({length:24},(_,i)=>i+1)],['upcomingHorizonDays','Upcoming days',[1,2,3,4,5,6,7]],
  ['maximumAgendaRows','Agenda rows',[1,2,3,4]],['previewAccess','Preview data state',['available','permission','unavailable','no-selection','disabled']],
])field(key,label,'select',values);
field('previewDate','Preview date','date');field('previewTime','Preview time','time');
field('profile','Local settings profile','text');field('timezone','Timezone','text');field('locale','Locale','text');
field('progressWindowMinutes','Approach window minutes','number');
for(const key of Object.keys(dials))field(key,key==='eventDensity'?'Preview event density':pretty(key),'range');
for(const [key,title] of Object.entries(flags))field(key,title,'checkbox');
for(let i=0;i<4;i++)field('module'+i,'Metric '+(i+1),'select',Object.keys(metricNames));
const e=key=>fields[key].el;
function set(key,val){if(e(key).type==='checkbox')e(key).checked=Boolean(val);else e(key).value=val??'';}
function defaults(layout,reset){
  const o=configure(layout);
  for(const [key,val] of Object.entries(o))if(key in fields)set(key,dials[key]?Math.round(val*100):val);
  set('selectionMode','inherit');
  o.modules.forEach((v,i)=>set('module'+i,v));
  if(reset){set('previewDate','2026-11-29');set('previewTime','18:15');set('eventDensity',1);set('previewAccess','available');}
}
function paint(canvas,o,m){
  const [w,h]=reference[o.family]; const scale=3;
  canvas.width=w*scale;canvas.height=h*scale;
  canvas.style.aspectRatio=w+' / '+h;
  canvas.setAttribute('aria-label',pretty(o.layout)+' illustrative calendar preview');
  const ctx=canvas.getContext('2d');ctx.scale(scale,scale);
  ctx.fillStyle=original.background;ctx.fillRect(0,0,w,h);
  for(const item of render(o,m,w,h,scale)){
    ctx.fillStyle=item.color;ctx.globalAlpha=item.type==='rect'?item.alpha:1;
    if(item.type==='rect'){
      ctx.beginPath();ctx.roundRect(item.x,item.y,item.w,item.h,Math.min(item.radius,item.w/2,item.h/2));ctx.fill();
    }else{
      ctx.font=item.size+'px '+(item.font==='system'?'system-ui, sans-serif':'ui-monospace, monospace');
      ctx.textAlign=item.align;ctx.textBaseline='top';
      const dx=item.align==='center'?item.w/2:item.align==='right'?item.w:0;
      ctx.fillText(item.text,item.x+dx,item.y+item.size*0.13,item.w);
    }
  }
}
const simulation=new Set(['previewDate','previewTime','eventDensity','previewAccess']);
const numeric=new Set(['startHour','endHour','intervalMinutes','progressWindowMinutes','upcomingHorizonDays','maximumAgendaRows']);
function update(){
  const cfg={};
  for(const [key,{el}] of Object.entries(fields)){
    if(simulation.has(key)||key.startsWith('module'))continue;
    cfg[key]=el.type==='checkbox'?el.checked:dials[key]?Number(el.value)/100:numeric.has(key)?Number(el.value):el.value.trim();
  }
  const localSelection=cfg.selectionMode;
  // An unset field inherits the source chosen in Scriptable. Explicit selected uses that profile's IDs.
  if(localSelection==='inherit')delete cfg.selectionMode;
  cfg.modules=Array.from({length:4},(_,i)=>e('module'+i).value);
  const o=configure(cfg);
  const is=(...keys)=>keys.includes(o.layout);
  const mt=is('pocket','signature','mosaic','mosaic-mini','command','chronicle','orbit');
  const density=is('mosaic','mosaic-mini','chronicle');
  const timing=is('next','horizon','planner','observatory');
  const schedule=is('planner','timeline','rhythm','observatory');
  const events=layouts[o.layout].access!=='none';
  const show={
    weekStart:!is('date','next','horizon','load-mini'),showWeekNumbers:mt&&!is('orbit'),
    showAdjacentMonthDates:mt&&!is('orbit'),progressMode:is('mosaic-mini','mosaic','orbit'),
    densityMode:density,pureDisplay:is('mosaic-mini','mosaic','orbit'),weekendStyle:mt,
    showDateLabels:is('orbit'),showEventRing:is('orbit'),showNextEvent:is('command','observatory'),
    eventDetails:events,selectionMode:events,completedEvents:is('agenda','timeline','planner'),
    eventColorMode:events,includeAllDay:events,separateAllDayEvents:is('agenda','timeline','planner'),
    preferOngoingEvent:timing||is('agenda'),showEventIndicators:mt||is('week-mini','weekline'),
    showOverflowIndicator:is('agenda','timeline','weekline'),showCurrentTimeMarker:is('timeline','planner'),
    showContinuationIndicators:is('timeline','planner'),upcomingHorizonDays:timing||is('command'),
    adaptiveUnits:timing,countdownPrecision:timing,progressWindowMinutes:is('horizon'),
    maximumAgendaRows:is('agenda'),startHour:schedule,endHour:schedule,intervalMinutes:is('rhythm'),
    excludeFreeEventsFromOccupancy:is('load-mini','rhythm','observatory','planner')||density,
    excludeAllDayFromOccupancy:is('load-mini','rhythm','observatory','planner')||density,
  };
  for(let i=0;i<4;i++)show['module'+i]=is('observatory');
  for(const [key,on] of Object.entries(show))fields[key].l.hidden=!on;
  for(const key of Object.keys(dials))fields[key].caption.textContent=fields[key].title+' · '+e(key).value+(key==='eventDensity'?'':'%');
  const sample={...o,timezone:o.timezone==='device'?'Asia/Kolkata':o.timezone,locale:o.locale==='system'?'en-GB':o.locale,
    selectionMode:'all'};
  const c=clock(sample);
  const civil=Date.parse(e('previewDate').value+'T'+e('previewTime').value+':00Z');
  const now=Number.isFinite(civil)?c.instant(civil):Date.parse('2026-11-29T12:45:00Z');
  const state=e('previewAccess').value;
  const source=state==='available'&&o.eventDetails!=='date-only'?demo(now,c,sample,Number(e('eventDensity').value)):
    {status:o.eventDetails==='date-only'?'disabled':state,events:[],demo:true};
  const spec=layouts[o.layout];
  paint(preview,sample,modelFor(now,c,sample,source,spec));
  preview.style.setProperty('--display-width',o.family==='small'?'245px':o.family==='large'?'350px':'470px');
  output.value=JSON.stringify({...cfg,startHour:o.startHour,endHour:o.endHour,modules:o.modules});
  status.textContent='';
}
function reset(){defaults('signature',true);update();}
form.addEventListener('submit',ev=>ev.preventDefault());
form.addEventListener('input',ev=>{
  if(ev.target===e('layout'))defaults(e('layout').value,false);
  if(ev.target===e('preset')){const a=presets[e('preset').value];set('glow',a.glow*100);set('brightness',a.brightness*100);}
  update();
});
document.getElementById('reset').addEventListener('click',reset);
document.getElementById('copy').addEventListener('click',async()=>{
  try{await navigator.clipboard.writeText(output.value);status.textContent='Copied';}
  catch{output.select();status.textContent=document.execCommand('copy')?'Copied':'Configuration selected';}
});
for(const [layout,spec] of Object.entries(layouts)){
  const tile=document.createElement('figure'),can=document.createElement('canvas'),cap=document.createElement('figcaption');
  cap.textContent=pretty(layout);
  can.style.setProperty('--card-width',spec.family==='small'?'175px':spec.family==='large'?'225px':'100%');
  const o=configure({layout,locale:'en-GB',timezone:'Asia/Kolkata',selectionMode:'all',eventDetails:'full',completedEvents:'show'});
  const now=Date.parse('2026-11-29T12:45:00Z'),c=clock(o);
  paint(can,o,modelFor(now,c,o,demo(now,c,o),spec));
  tile.append(can,cap);document.getElementById('gallery').append(tile);
}
for(const [name,bitmap] of Object.entries(icons)){
  const figure=document.createElement('figure'),can=document.createElement('canvas'),cap=document.createElement('figcaption');
  cap.textContent=pretty(name);can.width=can.height=108;
  can.setAttribute('role','img');can.setAttribute('aria-label',cap.textContent);
  const ctx=can.getContext('2d');
  bitmap.forEach((row,r)=>Array.from(row).forEach((dot,c)=>{ctx.fillStyle=dot==='1'?original.white:original.inactive;ctx.fillRect(9+c*10,9+r*10,8,8);}));
  figure.append(can,cap);document.getElementById('icons').append(figure);
}
reset();
