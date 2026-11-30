const { themeInput, resolveTheme } = require('../../themes/resolver');
const { original, editions, presets } = require('../../themes/original');
const {traversal}=require('../../components/matrix');
const registry=require('./registry');
const defaultLayout={small:'age',medium:'existence',large:'atlas'};
const reference={small:[158,158],medium:[338,158],large:[338,354]};
const owns=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
const present='#74FF98',memory='#C7B5FF',future='#BEDCFF';

function parse(value){
  if(value&&typeof value==='object'&&!Array.isArray(value))return value;
  if(typeof value!=='string'||!value.trim())return {};
  if(owns(registry,value.trim()))return {layout:value.trim()};
  try{
    const data=JSON.parse(value);
    return data&&typeof data==='object'&&!Array.isArray(data)?data:{setupError:true};
  }catch{return {setupError:true};}
}
function configure(parameter,family,profile, catalog){
  const p=parse(parameter);
  const theme = resolveTheme(themeInput(p).value, catalog);
  const { editions, presets, tokens } = theme;
  const requested=typeof p.layout==='string'?p.layout:p.layout?.selected;
  family=owns(defaultLayout,family)?family:owns(registry,requested)?registry[requested].family:'medium';
  const layout=owns(registry,requested)&&registry[requested].family===family?requested:defaultLayout[family];
  const spec=registry[layout];
  const a={...p.appearance,...p.content,...p.matrix,...p};
  const pick=(value,items,fallback)=>items.includes(value)?value:fallback;
  const flag=(key,fallback=true)=>typeof a[key]==='boolean'?a[key]:fallback;
  const num=(value,min,max,fallback)=>Number.isFinite(value)?Math.max(min,Math.min(max,value)):fallback;
  const palette=pick(a.palette,Object.keys(editions),'white');
  const preset=pick(a.preset,Object.keys(presets),'soft-glow');
  const philosophy=pick(a.philosophy,['presence','perspective','reflection'],profile?.visualization.philosophy??'presence');
  return {themeId:theme.id,theme,layout,family,spec,referenceSize:reference[family],palette,preset,color:editions[palette],philosophy,
    setupError:p.setupError===true,demo:p.demo===true,
    glow:num(a.glow??a.glowIntensity,0,1,presets[preset].glow),brightness:num(a.brightness,.2,1,presets[preset].brightness),
    roundness:num(a.roundness??a.cornerRadiusRatio,0,.5,tokens.roundness),
    showFutureIntervals:flag('showFutureIntervals'),showInactivePixels:flag('showFutureIntervals'),showCurrentInterval:flag('showCurrentInterval'),
    showAge:flag('showAge'),showChapter:flag('showChapter'),showHorizonPercentage:flag('showHorizonPercentage',false),
    showBirthDate:flag('showBirthDate',false),showMilestones:flag('showMilestones'),showBirthEntry:flag('showBirthEntry',false),
    showPersonalMessage:flag('showPersonalMessage',profile?.showPersonalMessage??false),
    showHeader:flag('showHeader'),showFooter:flag('showFooter'),
    showBranding:flag('showBranding',p.branding?.visible===true),fractionalFill:flag('fractionalFill'),
    fillDirection:pick(a.fillDirection,traversal,'horizontal'),
    calendarOrder:pick(a.calendarOrder,['chronological','decade-blocks'],'chronological'),
    densityMode:pick(a.densityMode,['auto','grouped'],'auto'),
    pureDisplay:spec.pureDisplay&&flag('pureDisplay',false)};
}
function publicParameter(input,layout,catalog){
  const p=parse(input);
  const raw={...p.appearance,...p.content,...p.matrix,...p};
  const inputTheme=themeInput(p);
  const o=configure({...raw,layout:layout??raw.layout,theme:inputTheme.value},undefined,undefined,catalog);
  const keys=['layout','palette','preset','glow','brightness','roundness','philosophy','showFutureIntervals','showCurrentInterval',
    'showAge','showChapter','showHorizonPercentage','showBirthDate','showBirthEntry','showMilestones','showPersonalMessage',
    'showHeader','showFooter','showBranding','fractionalFill','fillDirection','calendarOrder','densityMode','pureDisplay'];
  const result=Object.fromEntries(keys.map(key=>[key,o[key]]));
  if(inputTheme.present || o.themeId!=='original')result.theme=o.themeId;
  return result;
}
module.exports={parse,configure,publicParameter,registry,reference,original,editions,presets,traversal,present,memory,future};
