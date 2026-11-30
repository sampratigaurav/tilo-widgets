const {configure,registry,reference,original,editions,presets,traversal}=require('./config');
const {sample}=require('./demo');
const {widgetModel}=require('./select');
const {render}=require('./face');
const icons=require('./icons');

const form=document.getElementById('controls'),preview=document.getElementById('preview');
const output=document.getElementById('output'),status=document.getElementById('status');
const privateOutput=document.getElementById('private');
const fields={};
const sizeOrder=['small','medium','large'];
const names=sizeOrder.flatMap(family=>Object.keys(registry).filter(key=>registry[key].family===family));
const pretty=value=>String(value).split('-').map(p=>p.charAt(0).toUpperCase()+p.slice(1)).join(' ');
const sliders={journeyDays:[1,730,1],elapsed:[0,100,.01],glow:[0,1,.01],brightness:[.2,1,.01],roundness:[0,.5,.01]};
const flags={showProgress:'Progress',showHeader:'Header',showFooter:'Footer',showEventName:'Event name',
  showEventDate:'Event date',showEventIcon:'Event icon',showLeadingZeros:'Leading zeroes',adaptiveUnits:'Adaptive units',
  pureDisplay:'Pure artwork',fractionalFill:'Fractional cell fill',showInactivePixels:'Inactive LEDs',
  showNeckPixel:'Hourglass neck',showCurrentPosition:'Current position marker',showBranding:'Tilo branding',
  useCategoryPalette:'Category palette',includePrivate:'Include preview title and dates in a private export'};

function field(key,title,type,choices=[]){
  const group=document.createElement('label'),label=document.createElement('span');
  const el=document.createElement(type==='select'?'select':'input');
  label.textContent=title;label.id='label-'+key;el.setAttribute('aria-labelledby',label.id);
  if(type==='select')for(const value of choices)el.add(new Option(pretty(value),value));
  else el.type=type;
  if(type==='range')[el.min,el.max,el.step]=sliders[key];
  if(type==='checkbox')group.className='toggle';
  group.append(type==='checkbox'?el:label,type==='checkbox'?label:el);
  form.append(group);fields[key]={el,label,group,title};
}
field('layout','Layout','select',names);
field('title','Simulated event title','text');
field('journeyDays','Simulated journey length','range');
field('elapsed','Simulated elapsed progress','range');
for(const [key,title,choices] of [
  ['palette','LED edition',Object.keys(editions)],['preset','Illumination preset',Object.keys(presets)],
  ['direction','Progress quantity',['elapsed','remaining']],['fillDirection','Matrix traversal',traversal],
  ['orbitDirection','Orbit direction',['clockwise','counterclockwise']],['icon','Preview icon',Object.keys(icons)],
  ['urgency','Urgency',['default','enabled','disabled']],['weekStart','Week start',['system','monday','sunday']],
  ['timeFormat','Event time format',['system','12h','24h']],
])field(key,title,'select',choices);
for(const [key,title] of [['glow','Glow'],['brightness','Brightness'],['roundness','Roundness']])field(key,title,'range');
for(const [key,title] of Object.entries(flags))field(key,title,'checkbox');
const el=key=>fields[key].el;
function set(key,value){if(el(key).type==='checkbox')el(key).checked=!!value;else el(key).value=value??'';}
function defaults(layout,reset){
  const o=configure(layout);
  for(const [key,value] of Object.entries(o))if(key in fields&&key!=='weekStart')set(key,value);
  set('urgency','default');set('weekStart','system');set('timeFormat','system');
  if(reset){
    set('title','Launch Day');set('icon','launch');set('journeyDays',100);set('elapsed',57.65);set('includePrivate',false);
    set('useCategoryPalette',false);
  }
}
function paint(canvas,o,m){
  const [w,h]=reference[o.family],scale=3;
  canvas.width=w*scale;canvas.height=h*scale;canvas.style.aspectRatio=w+' / '+h;
  canvas.setAttribute('aria-label',pretty(o.layout)+' simulated countdown');
  const c=canvas.getContext('2d');c.scale(scale,scale);c.fillStyle=original.background;c.fillRect(0,0,w,h);
  for(const cmd of render(o,m,w,h,scale)){
    c.fillStyle=cmd.color;c.globalAlpha=cmd.type==='rect'?cmd.alpha:1;
    if(cmd.type==='rect'){
      c.beginPath();c.roundRect(cmd.x,cmd.y,cmd.w,cmd.h,Math.min(cmd.radius,cmd.w/2,cmd.h/2));c.fill();
    }else{
      c.font=cmd.size+'px ui-monospace, monospace';c.textAlign=cmd.align;c.textBaseline='top';
      const dx=cmd.align==='center'?cmd.w/2:cmd.align==='right'?cmd.w:0;
      c.fillText(cmd.text,cmd.x+dx,cmd.y+cmd.size*.13,cmd.w);
    }
  }
}
const previewKeys=['title','journeyDays','elapsed','icon','includePrivate'];
function update(){
  const data={};
  for(const [key,{el}] of Object.entries(fields)){
    if(previewKeys.includes(key)||key==='urgency')continue;
    data[key]=el.type==='checkbox'?el.checked:key in sliders?Number(el.value):el.value;
  }
  if(el('urgency').value!=='default')data.urgencyEnabled=el('urgency').value==='enabled';
  const spec=registry[data.layout];
  const is=(...keys)=>keys.includes(data.layout);
  const show={
    fillDirection:!!spec.supportsTraversal,orbitDirection:is('orbit','orbit-mini','atlas'),
    showCurrentPosition:is('orbit','orbit-mini','atlas','horizon'),showNeckPixel:is('sand','hourglass'),
    direction:is('epoch','journey','orbit','mosaic','orbit-mini','stack','observatory','atlas','command-center','momentum'),
    weekStart:is('calendar'),pureDisplay:!!spec.supportsPureDisplay,
  };
  for(const [key,visible] of Object.entries(show)){
    fields[key].group.hidden=!visible;
    if(!visible)delete data[key];
  }
  for(const key of Object.keys(sliders)){
    const field=fields[key],v=Number(el(key).value);
    field.label.textContent=field.title+' · '+(key==='elapsed'?v.toFixed(2)+'%':key==='journeyDays'?v+' days':Math.round(v*100)+'%');
  }
  if(el('useCategoryPalette').checked)delete data.palette;
  const demo=sample(data.layout,{title:el('title').value,icon:el('icon').value,
    journeyDays:Number(el('journeyDays').value),elapsed:Number(el('elapsed').value)});
  const {options,model}=widgetModel({...demo.parameter,...data},spec.family,demo.library,demo.now,'UTC');
  paint(preview,options,model);
  preview.style.setProperty('--display-width',options.family==='small'?'249px':options.family==='large'?'340px':'470px');
  output.value=JSON.stringify(data);
  const include=el('includePrivate').checked;
  document.getElementById('private-export').hidden=!include;
  privateOutput.value=include?JSON.stringify({schemaVersion:1,events:demo.library.events.filter(e=>e.id==='launch-day'),
    groups:[],instances:[],preferences:{selectedEventId:'launch-day'}},null,2):'';
  status.textContent='';
}
function reset(){defaults('epoch',true);update();}
form.addEventListener('submit',e=>e.preventDefault());
form.addEventListener('input',e=>{
  if(e.target===el('layout'))defaults(el('layout').value,false);
  if(e.target===el('preset')){
    const preset=presets[el('preset').value];set('glow',preset.glow);set('brightness',preset.brightness);
  }
  update();
});
document.getElementById('reset').addEventListener('click',reset);
async function copy(field){
  try{await navigator.clipboard.writeText(field.value);status.textContent='Copied';}
  catch{field.select();status.textContent=document.execCommand('copy')?'Copied':'Configuration selected';}
}
document.getElementById('copy').addEventListener('click',()=>copy(output));
document.getElementById('copy-private').addEventListener('click',()=>copy(privateOutput));
for(const layout of names){
  const spec=registry[layout],card=document.createElement('figure'),canvas=document.createElement('canvas'),label=document.createElement('figcaption');
  const demo=sample(layout);
  label.textContent=pretty(layout);canvas.style.setProperty('--card-width',spec.family==='small'?'185px':'100%');
  const {options,model}=widgetModel({layout,...demo.parameter,weekStart:'monday'},spec.family,demo.library,demo.now,'UTC');
  paint(canvas,options,model);
  card.append(canvas,label);document.getElementById('gallery').append(card);
}
for(const [name,{rows}] of Object.entries(icons)){
  const card=document.createElement('figure'),canvas=document.createElement('canvas'),label=document.createElement('figcaption');
  label.textContent=pretty(name);canvas.width=canvas.height=108;canvas.setAttribute('role','img');canvas.setAttribute('aria-label',label.textContent);
  const c=canvas.getContext('2d');
  rows.forEach((row,y)=>[...row].forEach((v,x)=>{c.fillStyle=v==='1'?original.white:original.inactive;c.fillRect(9+x*10,9+y*10,8,8);}));
  card.append(canvas,label);document.getElementById('icons').append(card);
}
reset();
