const {configure,layouts,reference,original,editions,presets,resolutions,targets,moduleTypes,traversal} = require('./config');
const {meanModel,meanLight,demoTime,curveSamples,LUNATION} = require('./model');
const {render} = require('./face');
const {icons} = require('./icons');

const form=document.getElementById('controls');
const preview=document.getElementById('preview');
const output=document.getElementById('output');
const status=document.getElementById('status');
const fields={};
const pretty=value=>String(value).split('-').map(part=>part.charAt(0).toUpperCase()+part.slice(1)).join(' ');
const sliders={
  age:[0,LUNATION,0.001],glow:[0,1,0.01],brightness:[0.2,1,0.01],roundness:[0,0.5,0.01],
  rotation:[0,360,1],haloOpacity:[0,1,0.01],
};
const checks={
  enableExperimentalResolutions:'Enable experimental resolution',fractionalEdges:'Fractional disk edges',
  showNewMoonOutline:'New Moon outline',fractionalFill:'Fractional cell fill',showCurrentPosition:'Current position marker',
  showEventMarkers:'Graph event labels',showPhaseLabels:'Phase labels',highlightCurrentPhase:'Highlight current phase',
  adaptiveUnits:'Adaptive countdown units',showLeadingZeros:'Leading zeroes',showHeader:'Header',showFooter:'Footer',
  showPhaseName:'Phase name',showIllumination:'Illumination',showLunarAge:'Lunar age',showProviderStatus:'Provider status',
  showEstimateLabel:'Spell out estimate label',showInactivePixels:'Inactive LEDs',showBranding:'Tilo branding',pureDisplay:'Pure artwork',
  allowFallback:'Allow mean-cycle fallback',
};
const modules=Array.from({length:4},(_,i)=>'module'+(i+1));
function field(key,title,type,choices=[]){
  const group=document.createElement('label'), label=document.createElement('span');
  const el=document.createElement(type==='select'?'select':'input');
  label.textContent=title;label.id='label-'+key;el.setAttribute('aria-labelledby',label.id);
  if(type==='select')for(const value of choices)el.add(new Option(pretty(value),value));
  else el.type=type;
  if(type==='range')[el.min,el.max,el.step]=sliders[key];
  if(type==='checkbox')group.className='toggle';
  group.append(type==='checkbox'?el:label,type==='checkbox'?label:el);
  form.append(group);fields[key]={el,label,group,title};
}
field('layout','Layout','select',Object.keys(layouts));
field('age','Simulated lunar age','range');
for(const [key,title,choices] of [
  ['palette','LED edition',Object.keys(editions)],['preset','Illumination preset',Object.keys(presets)],
  ['provider','Widget astronomy provider',['ephemeris','mean-cycle']],['resolution','Disk resolution',resolutions],
  ['orientation','Disk orientation',['northern-style','southern-style','custom']],['shadowMode','Shadow',['matrix','earthshine','hidden']],
  ['ringMode','Ring mode',['cycle','decorative','hidden']],['ringDirection','Ring direction',['clockwise','counterclockwise']],
  ['eventTarget','Countdown target',Object.keys(targets)],['illuminationPrecision','Illumination decimals',[0,1]],
  ['agePrecision','Age decimals',[0,1]],['cyclePrecision','Cycle decimals',[0,1]],['numericStyle','Numeric style',['monospace','matrix']],
  ['fillDirection','Matrix traversal',traversal],['timeFormat','Event time format',['24h','12h']],
  ['phaseArrangement','Phase arrangement',['row','grid']],
])field(key,title,'select',choices);
for(const key of ['glow','brightness','roundness','rotation','haloOpacity'])field(key,pretty(key.replace(/[A-Z]/g,m=>' '+m.toLowerCase())),'range');
field('haloColor','Halo color','color');
field('timezone','Event timezone','text');
for(const [i,key] of modules.entries())field(key,'Observatory tile '+(i+1),'select',moduleTypes);
for(const [key,title] of Object.entries(checks))field(key,title,'checkbox');

const el=key=>fields[key].el;
function set(key,value){if(el(key).type==='checkbox')el(key).checked=value;else el(key).value=value??'';}
function defaults(layout,reset){
  const o=configure(layout);
  for(const [key,value] of Object.entries(o))if(key in fields)set(key,value);
  modules.forEach((key,i)=>set(key,o.modules[i]));
  if(reset)set('age',10.2);
}
function paint(canvas,o,m){
  const [w,h]=reference[o.family],scale=3;
  canvas.width=w*scale;canvas.height=h*scale;canvas.style.aspectRatio=w+' / '+h;
  canvas.setAttribute('aria-label',pretty(o.layout)+' simulated lunar preview');
  const ctx=canvas.getContext('2d');ctx.scale(scale,scale);ctx.fillStyle=original.background;ctx.fillRect(0,0,w,h);
  for(const item of render(o,m,w,h,scale)){
    ctx.fillStyle=item.color;ctx.globalAlpha=item.type==='rect'?item.alpha:1;
    if(item.type==='rect'){
      ctx.beginPath();ctx.roundRect(item.x,item.y,item.w,item.h,Math.min(item.radius,item.w/2,item.h/2));ctx.fill();
    }else{
      ctx.font=item.size+'px ui-monospace, monospace';ctx.textAlign=item.align;ctx.textBaseline='top';
      const offset=item.align==='center'?item.w/2:item.align==='right'?item.w:0;
      ctx.fillText(item.text,item.x+offset,item.y+0.13*item.size,item.w);
    }
  }
}
function simulation(o,age,gallery){
  const m=meanModel(demoTime(age),!gallery);
  if(gallery)m.metadata.estimated=false;
  if(o.layout==='lunation')m.curve=curveSamples(m.cycle.previousNewMoonMs,m.cycle.nextNewMoonMs,121,(_,p)=>meanLight(p));
  return m;
}
function update(){
  const raw={};
  const numeric=['resolution','agePrecision','cyclePrecision','illuminationPrecision'];
  for(const [key,{el}] of Object.entries(fields)){
    if(key==='age'||modules.includes(key))continue;
    raw[key]=el.type==='checkbox'?el.checked:key in sliders||numeric.includes(key)?Number(el.value):el.value.trim();
  }
  if(raw.layout==='observatory')raw.modules=modules.map(key=>el(key).value);
  const o=configure(raw), spec=layouts[o.layout];
  const is=(...keys)=>keys.includes(o.layout);
  const ring=is('luna','luna-mini','orbital','orbit-mini','eclipse','halo');
  const event=is('selene','full-moon','observatory'), phases=is('phases','phase-mini');
  const show={
    resolution:!!spec.disk,enableExperimentalResolutions:!!spec.disk,orientation:!!spec.disk,
    rotation:!!spec.disk&&o.orientation==='custom',shadowMode:!!spec.disk,fractionalEdges:!!spec.disk,
    showNewMoonOutline:!!spec.disk&&o.shadowMode==='hidden',ringMode:ring,ringDirection:ring&&o.ringMode!=='hidden',
    haloColor:ring&&(o.ringMode==='decorative'||is('eclipse')),haloOpacity:ring&&o.ringMode==='decorative',
    eventTarget:is('selene','full-moon'),fillDirection:is('monolith'),pureDisplay:spec.pure,
    timezone:event,timeFormat:event,adaptiveUnits:event,showLeadingZeros:event,
    showPhaseLabels:phases,highlightCurrentPhase:phases,phaseArrangement:is('phases'),showEventMarkers:is('lunation'),
    showCurrentPosition:ring||is('lunation','lunar-age'),allowFallback:o.provider==='ephemeris',
  };
  for(const key of modules)show[key]=is('observatory');
  for(const [key,on] of Object.entries(show))fields[key].group.hidden=!on;
  for(const option of el('resolution').options)option.disabled=+option.value===41&&!o.enableExperimentalResolutions;
  for(const [key] of Object.entries(sliders)){
    const value=Number(el(key).value);
    fields[key].label.textContent=fields[key].title+' · '+(key==='age'?value.toFixed(2)+' d':key==='rotation'?value+'°':Math.round(value*100)+'%');
  }
  paint(preview,o,simulation(o,Number(el('age').value),false));
  preview.style.setProperty('--display-width',o.family==='small'?'249px':'470px');
  for(const [key,on] of Object.entries(show))if(!on)delete raw[key];
  if(spec.disk)raw.resolution=o.resolution;
  output.value=JSON.stringify(raw);
  status.textContent='';
}
function reset(){defaults('luna',true);update();}
form.addEventListener('submit',event=>event.preventDefault());
form.addEventListener('input',event=>{
  if(event.target===el('layout'))defaults(el('layout').value,false);
  if(event.target===el('preset')){const p=presets[el('preset').value];set('glow',p.glow);set('brightness',p.brightness);}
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
  const o=configure({layout,timezone:'UTC',showProviderStatus:false});
  paint(canvas,{...o,gallery:true},simulation(o,10.2,true));
  card.append(canvas,label);document.getElementById('gallery').append(card);
}
for(const [name,map] of Object.entries(icons)){
  const card=document.createElement('figure'),canvas=document.createElement('canvas'),label=document.createElement('figcaption');
  label.textContent=pretty(name);canvas.width=canvas.height=108;
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label',label.textContent);
  const ctx=canvas.getContext('2d');
  map.forEach((row,y)=>[...row].forEach((v,x)=>{ctx.fillStyle=v==='1'?original.white:original.inactive;ctx.fillRect(9+x*10,9+y*10,8,8);}));
  card.append(canvas,label);document.getElementById('icons').append(card);
}
reset();
