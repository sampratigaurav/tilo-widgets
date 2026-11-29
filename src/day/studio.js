const {configure,layouts,reference,original,editions,presets,modes,traversal,supported}=require('./config');
const {dayModel,parseClock}=require('./engine');
const {clock,minute}=require('../calendar/engine');
const {render}=require('./face');
const {icons}=require('./icons');

const form=document.getElementById('controls'), preview=document.getElementById('preview');
const output=document.getElementById('output'),status=document.getElementById('status');
const fields={};
const pretty=value=>String(value).split('-').map(s=>s[0].toUpperCase()+s.slice(1)).join(' ');
const sliders={glow:[0,100,5],brightness:[20,100,5],roundness:[0,50,5]};
const schedule=['wakeTime','bedTime','workStart','workEnd','customStart','customEnd'];
const customPhases=Array.from({length:4},(_,i)=>['phaseName'+i,'phaseStart'+i,'phaseEnd'+i]).flat();
const flags={
  showCurrentInterval:'Current interval marker',fractionalFill:'Fractional fill',showInactivePixels:'Inactive LEDs',
  showHeader:'Header',showFooter:'Footer',showCurrentTime:'Current time',showElapsedTime:'Elapsed duration',
  showRemainingTime:'Remaining duration',showPercentage:'Percentage',showIntervalCount:'Interval count',
  showIntervalDuration:'Interval duration',showLeadingZeros:'Leading zeros',showMinutes:'Show minutes',
  adaptiveUnits:'Adaptive duration units',pureDisplay:'Pure artwork',showNextWindowStart:'Next window time',
  showCenterMetric:'Orbit center number',showNeckPixel:'Hourglass neck',showAxisLabels:'Horizon axes',
  showArcGuide:'Horizon guide',continuousPositionMarker:'Continuous arc marker',showCurrentPhase:'Active phase',
  useEqualCustomWindowPhases:'Equal custom-window phases',brandTiles:'Quadrant brand tiles',
  enableExperimentalResolutions:'Enable experimental resolution',customPhases:'Define four phases',
  includeSchedule:'Include personal schedule in exported JSON',
};
function field(key,title,type,choices=[]){
  const l=document.createElement('label'), label=document.createElement('span');
  const el=document.createElement(type==='select'?'select':'input');
  label.textContent=title;label.id='label-'+key;
  el.setAttribute('aria-labelledby',label.id);
  if(type==='select')for(const v of choices)el.add(new Option(pretty(v),v));
  else el.type=type;
  if(sliders[key])[el.min,el.max,el.step]=sliders[key];
  if(type==='checkbox')l.className='toggle';
  l.append(type==='checkbox'?el:label,type==='checkbox'?label:el);form.append(l);
  fields[key]={el,l,label,title};
}
for(const [key,title,choices] of [
  ['layout','Layout',Object.keys(layouts)],['mode','Time window',modes],['palette','LED edition',Object.keys(editions)],
  ['preset','Illumination',Object.keys(presets)],['direction','Progress quantity',['elapsed','remaining']],
  ['resolution','Matrix resolution',supported],['fillDirection','Cell traversal',traversal],
  ['percentagePrecision','Percentage decimals',[0,1]],['timeFormat','Time format',['24h','12h']],
  ['overnightGapState','Between overnight windows',['complete','waiting']],['orbitDirection','Orbit direction',['clockwise','counterclockwise']],
  ['barDirection','Bar direction',['forward','reverse']],['stackDirection','Stack direction',['bottom-up','top-down']],
])field(key,title,'select',choices);
field('previewDate','Preview date','date');field('previewTime','Preview time','time');
field('timezone','Timezone','text');
for(const key of schedule)field(key,key.replace(/[A-Z]/g,m=>' '+m.toLowerCase()).replace(/^./,m=>m.toUpperCase()),'text');
for(const key of Object.keys(sliders))field(key,pretty(key),'range');
for(const [key,title] of Object.entries(flags))field(key,title,'checkbox');
for(let i=0;i<4;i++){
  field('phaseName'+i,'Phase '+(i+1)+' name','text');
  field('phaseStart'+i,'Phase '+(i+1)+' start','text');
  field('phaseEnd'+i,'Phase '+(i+1)+' end','text');
}
const el=key=>fields[key].el;
function set(key,value){if(el(key).type==='checkbox')el(key).checked=!!value;else el(key).value=value??'';}
function defaults(layout,reset){
  const o=configure(layout);
  for(const [key,value] of Object.entries(o))if(key in fields&&
      (reset||!['timezone',...schedule].includes(key)))set(key,sliders[key]?Math.round(value*100):value);
  if(reset){
    set('previewDate','2026-11-29');set('previewTime','18:00');set('includeSchedule',false);set('customPhases',false);
    const names=['Night','Morning','Afternoon','Evening'];
    names.forEach((name,i)=>{
      set('phaseName'+i,name);set('phaseStart'+i,String(i*6).padStart(2,'0')+':00');set('phaseEnd'+i,String((i+1)*6).padStart(2,'0')+':00');
    });
  }
}
function paint(canvas,o,m){
  const [w,h]=reference[o.family],density=3;
  canvas.width=w*density;canvas.height=h*density;canvas.style.aspectRatio=w+' / '+h;
  canvas.setAttribute('aria-label',pretty(o.layout)+' illustrative Day preview');
  const ctx=canvas.getContext('2d');ctx.scale(density,density);ctx.fillStyle=original.background;ctx.fillRect(0,0,w,h);
  for(const item of render(o,m,w,h,density)){
    ctx.fillStyle=item.color;ctx.globalAlpha=item.type==='rect'?item.alpha:1;
    if(item.type==='rect'){
      ctx.beginPath();ctx.roundRect(item.x,item.y,item.w,item.h,Math.min(item.radius,item.w/2,item.h/2));ctx.fill();
    }else{
      ctx.font=item.size+'px ui-monospace, monospace';ctx.textAlign=item.align;ctx.textBaseline='top';
      const dx=item.align==='center'?item.w/2:item.align==='right'?item.w:0;
      ctx.fillText(item.text,item.x+dx,item.y+0.13*item.size,item.w);
    }
  }
}
function update(){
  const data={};
  for(const [key,{el}] of Object.entries(fields)){
    if(['previewDate','previewTime','includeSchedule','customPhases',...customPhases].includes(key))continue;
    data[key]=el.type==='checkbox'?el.checked:sliders[key]?Number(el.value)/100:
      ['resolution','percentagePrecision'].includes(key)?Number(el.value):el.value.trim();
  }
  if(el('customPhases').checked)data.phaseDefinitions=Array.from({length:4},(_,i)=>({
    name:el('phaseName'+i).value.trim(),start:el('phaseStart'+i).value.trim(),end:el('phaseEnd'+i).value.trim()}));
  const o=configure(data),spec=layouts[o.layout];
  const is=(...values)=>values.includes(o.layout);
  const matrix=!!spec.matrix&&spec.matrix!==16, phase=is('pulse','quadrant');
  const show={
    resolution:matrix,fillDirection:!!spec.matrix,enableExperimentalResolutions:matrix&&o.family==='medium',
    orbitDirection:is('meridian','orbit-mini'),showCenterMetric:is('meridian','orbit-mini'),
    showNeckPixel:is('hourglass','sand'),showAxisLabels:is('horizon'),showArcGuide:is('horizon'),
    continuousPositionMarker:is('horizon'),showCurrentPhase:phase,customPhases:phase,
    useEqualCustomWindowPhases:phase&&o.mode!=='full-day',brandTiles:is('quadrant'),
    barDirection:is('duality','percent'),stackDirection:is('stack'),pureDisplay:spec.pure,
    wakeTime:o.mode==='waking-hours',bedTime:o.mode==='waking-hours',
    workStart:o.mode==='working-hours',workEnd:o.mode==='working-hours',
    customStart:o.mode==='custom',customEnd:o.mode==='custom',overnightGapState:o.mode!=='full-day',
    showNextWindowStart:o.mode!=='full-day',includeSchedule:o.mode!=='full-day'||(phase&&el('customPhases').checked),
  };
  for(const key of customPhases)show[key]=phase&&el('customPhases').checked;
  for(const [key,on] of Object.entries(show))fields[key].l.hidden=!on;
  for(const option of el('resolution').options){
    option.disabled=Number(option.value)>=288&&(o.family!=='medium'||Number(option.value)===1440&&!o.enableExperimentalResolutions);
  }
  for(const option of el('fillDirection').options)option.disabled=is('awake-mini')&&['center-out','spiral'].includes(option.value);
  for(const key of Object.keys(sliders))fields[key].label.textContent=fields[key].title+' · '+el(key).value+'%';
  const sample={...o,timezone:o.timezone==='device'?'Asia/Kolkata':o.timezone};
  const c=clock(sample);
  const parsed=Date.parse(el('previewDate').value+'T00:00:00Z');
  const time=parseClock(el('previewTime').value);
  const instant=Number.isFinite(parsed)&&time!==null?c.instant(parsed+time*minute):Date.parse('2026-11-29T12:30:00Z');
  paint(preview,sample,dayModel(instant,sample));
  preview.style.setProperty('--display-width',o.family==='small'?'249px':'470px');
  const out={...data,fillDirection:o.fillDirection};
  if(o.resolution)out.resolution=o.resolution;else delete out.resolution;
  if(!phase)delete out.phaseDefinitions;
  if(!el('includeSchedule').checked){
    for(const key of schedule)delete out[key];
    delete out.phaseDefinitions;
  }
  output.value=JSON.stringify(out);
  status.textContent='';
}
function reset(){defaults('continuum',true);update();}
form.addEventListener('submit',event=>event.preventDefault());
form.addEventListener('input',event=>{
  if(event.target===el('layout'))defaults(el('layout').value,false);
  if(event.target===el('preset')){const p=presets[el('preset').value];set('glow',p.glow*100);set('brightness',p.brightness*100);}
  update();
});
document.getElementById('reset').addEventListener('click',reset);
document.getElementById('copy').addEventListener('click',async()=>{
  try{await navigator.clipboard.writeText(output.value);status.textContent='Copied';}
  catch{output.select();status.textContent=document.execCommand('copy')?'Copied':'Configuration selected';}
});
for(const [layout,spec] of Object.entries(layouts)){
  const card=document.createElement('figure'),canvas=document.createElement('canvas'),label=document.createElement('figcaption');
  label.textContent=pretty(layout);canvas.style.setProperty('--card-width',spec.family==='small'?'185px':'100%');
  const o=configure({layout,timezone:'Asia/Kolkata'});
  paint(canvas,o,dayModel(Date.parse('2026-11-29T12:30:00Z'),o));
  card.append(canvas,label);document.getElementById('gallery').append(card);
}
for(const [name,map] of Object.entries(icons)){
  const card=document.createElement('figure'),canvas=document.createElement('canvas'),label=document.createElement('figcaption');
  label.textContent=pretty(name);canvas.width=canvas.height=108;
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label',label.textContent);
  const c=canvas.getContext('2d');
  map.forEach((row,y)=>Array.from(row).forEach((v,x)=>{c.fillStyle=v==='1'?original.white:original.inactive;c.fillRect(9+x*10,9+y*10,8,8);}));
  card.append(canvas,label);document.getElementById('icons').append(card);
}
reset();
