const {configure,publicParameter,registry,reference,original,editions,presets,traversal}=require('./config');
const {sample}=require('./demo');
const {normalize}=require('./model');
const {render}=require('./face');
const icons=require('./icons');

const form=document.getElementById('controls'),preview=document.getElementById('preview');
const output=document.getElementById('output'),status=document.getElementById('status');
const fields={};
const sliders={age:[0,150,1],glow:[0,1,.01],brightness:[.2,1,.01],roundness:[0,.5,.01]};
const checks={showFutureIntervals:'Future intervals',showCurrentInterval:'Current marker',showHorizonPercentage:'Horizon percentage',
  showAge:'Age',showChapter:'Chapter',showBirthDate:'Show birth date on widget',showBirthEntry:'Birth entry in Chronicle',
  showMilestones:'Milestones',showPersonalMessage:'Personal message visible',showHeader:'Header',showFooter:'Footer',
  pureDisplay:'Pure artwork',fractionalFill:'Fractional cell fill',showBranding:'Tilo branding',century:'Confirm sample Century range'};
const pretty=value=>String(value).split('-').map(part=>part.charAt(0).toUpperCase()+part.slice(1)).join(' ');

function field(key,title,type,choices=[]){
  const group=document.createElement('label'),label=document.createElement('span');
  const el=document.createElement(type==='select'?'select':'input');
  label.textContent=title;label.id='label-'+key;el.setAttribute('aria-labelledby',label.id);
  if(type==='select')for(const value of choices)el.add(new Option(pretty(value),value));
  else el.type=type;
  if(type==='range')[el.min,el.max,el.step]=sliders[key];
  if(type==='number'){el.min=1;el.max=150;el.step=1;}
  if(type==='checkbox')group.className='toggle';
  group.append(type==='checkbox'?el:label,type==='checkbox'?label:el);form.append(group);
  fields[key]={el,label,group,title};
}
field('layout','Layout','select',Object.keys(registry));
field('age','Simulated age','range');
for(const [key,title,choices] of [
  ['horizon','Simulated horizon',['none',70,80,90,100,120,'custom']],
  ['philosophy','Philosophy',['presence','perspective','reflection']],['palette','LED edition',Object.keys(editions)],
  ['preset','Illumination preset',Object.keys(presets)],['fillDirection','Artwork traversal',traversal],
  ['calendarOrder','Calendar grouping',['chronological','decade-blocks']],['densityMode','Calendar density',['auto','grouped']],
  ['weekMode','Week rows',['birthday-year','continuous']],
])field(key,title,'select',choices);
field('customHorizon','Custom horizon years','number');
field('message','Simulated personal message','text');
for(const [key,title] of [['glow','Glow'],['brightness','Brightness'],['roundness','Roundness']])field(key,title,'range');
for(const [key,title] of Object.entries(checks))field(key,title,'checkbox');
const el=key=>fields[key].el;
function set(key,value){if(el(key).type==='checkbox')el(key).checked=!!value;else el(key).value=value??'';}
function defaults(layout,reset){
  const o=configure(layout);
  for(const [key,value] of Object.entries(o))if(key in fields)set(key,value);
  if(reset){
    set('age',24);set('horizon','90');set('customHorizon',90);set('weekMode','birthday-year');
    set('message','Enjoy the little things');set('century',false);
  }
}
function paint(canvas,o,m){
  const [w,h]=reference[o.family],density=3;
  canvas.width=w*density;canvas.height=h*density;canvas.style.aspectRatio=w+' / '+h;
  canvas.setAttribute('aria-label',pretty(o.layout)+' simulated Life preview');
  const c=canvas.getContext('2d');c.scale(density,density);c.fillStyle=original.background;c.fillRect(0,0,w,h);
  for(const cmd of render(o,m,w,h,density)){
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
const simulationKeys=['age','horizon','customHorizon','message','century','weekMode'];
function update(){
  const data={};
  for(const [key,{el}] of Object.entries(fields)){
    if(simulationKeys.includes(key))continue;
    data[key]=el.type==='checkbox'?el.checked:key in sliders?Number(el.value):el.value;
  }
  const is=(...keys)=>keys.includes(data.layout);
  const grid=is('months','seasons','life-calendar');
  const show={customHorizon:el('horizon').value==='custom',century:is('century'),weekMode:is('life-calendar'),
    message:is('reflection','moment'),showPersonalMessage:is('reflection','moment'),showBirthEntry:is('chronicle'),
    fillDirection:is('continuum','mosaic','duality'),fractionalFill:is('continuum','mosaic','duality'),
    densityMode:grid,calendarOrder:grid,pureDisplay:registry[data.layout].pureDisplay};
  for(const [key,visible] of Object.entries(show)){
    fields[key].group.hidden=!visible;
    if(!visible)delete data[key];
  }
  for(const key of Object.keys(sliders)){
    const f=fields[key],value=Number(el(key).value);
    f.label.textContent=f.title+' · '+(key==='age'?value+' years':Math.round(value*100)+'%');
  }
  const token=el('horizon').value;
  const custom=Number(el('customHorizon').value);
  const validCustom=Number.isInteger(custom)&&custom>=1&&custom<=150;
  const horizon=token==='none'||token==='custom'&&!validCustom?null:token==='custom'?custom:Number(token);
  const fixture=sample({age:Number(el('age').value),horizon,message:el('message').value,showMessage:data.showPersonalMessage});
  fixture.profile.visualization.centuryConfirmed=el('century').checked;
  fixture.profile.visualization.weekMode=el('weekMode').value;
  const options=configure(data,null,fixture.profile);
  paint(preview,options,normalize(fixture.profile,fixture.now));
  preview.style.setProperty('--display-width',options.family==='small'?'245px':options.family==='large'?'340px':'470px');
  output.value=JSON.stringify(publicParameter(data));status.textContent='';
}
function reset(){defaults('existence',true);update();}
form.addEventListener('submit',event=>event.preventDefault());
form.addEventListener('input',event=>{
  if(event.target===el('layout'))defaults(el('layout').value,false);
  if(event.target===el('preset')){
    const p=presets[el('preset').value];set('glow',p.glow);set('brightness',p.brightness);
  }
  update();
});
document.getElementById('reset').addEventListener('click',reset);
document.getElementById('copy').addEventListener('click',async()=>{
  try{await navigator.clipboard.writeText(output.value);status.textContent='Copied';}
  catch{output.select();status.textContent=document.execCommand('copy')?'Copied':'Configuration selected';}
});
const fixture=sample();
const model=normalize(fixture.profile,fixture.now);
for(const [layout,spec] of Object.entries(registry)){
  const card=document.createElement('figure'),canvas=document.createElement('canvas'),label=document.createElement('figcaption');
  label.textContent=layout==='decades-dashboard'?'Decades · Large':pretty(layout);
  canvas.style.setProperty('--card-width',spec.family==='small'?'185px':'100%');
  const galleryModel=['chapters','chronicle'].includes(layout)?{...model,milestones:model.milestones.filter(m=>m.id!=='trip')}:
    layout==='reflection'?{...model,milestones:model.milestones.filter(m=>m.id!=='adventure')}:model;
  paint(canvas,configure({layout,showHorizonPercentage:true,showBirthEntry:true},spec.family,fixture.profile),galleryModel);
  card.append(canvas,label);document.getElementById('gallery').append(card);
}
for(const [name,rows] of Object.entries(icons)){
  const card=document.createElement('figure'),canvas=document.createElement('canvas'),label=document.createElement('figcaption');
  label.textContent=pretty(name);canvas.width=canvas.height=108;
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label',label.textContent);
  const c=canvas.getContext('2d');
  rows.forEach((row,j)=>[...row].forEach((v,i)=>{c.fillStyle=v==='1'?original.white:original.inactive;c.fillRect(9+i*10,9+j*10,8,8);}));
  card.append(canvas,label);document.getElementById('icons').append(card);
}
reset();
