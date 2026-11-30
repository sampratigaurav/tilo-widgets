const { themeInput, resolveTheme } = require('../../themes/resolver');
const { original, editions, presets } = require('../../themes/original');
const {traversal}=require('../../components/matrix');
const registry=require('./registry');
const {categories}=require('./model');

const defaultLayout={small:'days',medium:'epoch',large:'observatory'};
const reference={small:[158,158],medium:[338,158],large:[338,354]};
const owns=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function parse(parameter){
  if(parameter&&typeof parameter==='object'&&!Array.isArray(parameter))return parameter;
  if(typeof parameter!=='string'||!parameter.trim())return {};
  const key=parameter.trim();
  if(owns(registry,key))return {layout:key};
  try {
    const p=JSON.parse(key);
    return p&&typeof p==='object'&&!Array.isArray(p)?p:{setupError:true};
  } catch { return {setupError:true}; }
}
function layoutFor(p,family){
  const requested=typeof p.layout==='string'?p.layout:p.layout?.selected;
  const familyKey=owns(defaultLayout,family)?family:owns(registry,requested)?registry[requested].family:'medium';
  const layout=owns(registry,requested)&&registry[requested].family===familyKey?requested:defaultLayout[familyKey];
  return {layout,family:familyKey};
}
function configure(parameter,family,event, catalog, resolvedTheme){
  const p=parse(parameter);
  const theme = resolvedTheme ?? resolveTheme(themeInput(p).value, catalog);
  const { editions, presets, tokens } = theme;
  const {layout,family:familyKey}=layoutFor(p,family);
  const spec=registry[layout];
  const a={...p.appearance,...p.content,...p.progress,...p.matrix,...p};
  const pick=(value,values,fallback)=>values.includes(value)?value:fallback;
  const flag=(value,fallback=true)=>typeof value==='boolean'?value:fallback;
  const num=(value,min,max,fallback)=>Number.isFinite(value)?Math.max(min,Math.min(max,value)):fallback;
  const preset=pick(a.preset,Object.keys(presets),'soft-glow');
  const palette=pick(a.palette,Object.keys(editions),event?.appearance.palette??(a.useCategoryPalette?categories[event?.category]:'white')??'white');
  const zoneWeekStart=()=>{
    try{
      const locale=new Intl.Locale(Intl.DateTimeFormat().resolvedOptions().locale);
      return (locale.getWeekInfo?.()??locale.weekInfo)?.firstDay%7 || ((locale.getWeekInfo?.()??locale.weekInfo)?.firstDay===7?0:1);
    }catch{return 1;}
  };
  return {themeId:theme.id,theme,layout,spec,family:familyKey,referenceSize:reference[familyKey],setupError:p.setupError===true,
    eventId:p.eventId,groupId:p.groupId,instanceId:p.instanceId,demo:p.demo===true,
    palette,preset,color:editions[palette],glow:num(a.glow??a.glowIntensity,0,1,presets[preset].glow),
    brightness:num(a.brightness,0.2,1,presets[preset].brightness),roundness:num(a.roundness??a.cornerRadiusRatio,0,0.5,tokens.roundness),
    direction:pick(a.direction,['elapsed','remaining'],'elapsed'),fillDirection:pick(a.fillDirection,traversal,'horizontal'),
    orbitDirection:pick(a.orbitDirection??p.orbit?.direction,['clockwise','counterclockwise'],'clockwise'),
    showCurrentPosition:flag(a.showCurrentPosition??p.orbit?.showCurrentPosition),fractionalFill:flag(a.fractionalFill),
    showInactivePixels:flag(a.showInactivePixels),showHeader:flag(a.showHeader),showFooter:flag(a.showFooter),
    showEventName:flag(a.showEventName),showEventDate:flag(a.showEventDate),showEventIcon:flag(a.showEventIcon),
    showProgress:flag(a.showProgress),showLeadingZeros:flag(a.showLeadingZeros),adaptiveUnits:flag(a.adaptiveUnits),
    showBranding:flag(a.showBranding??p.branding?.visible,false),showNeckPixel:flag(a.showNeckPixel),
    pureDisplay:spec.supportsPureDisplay===true&&flag(a.pureDisplay,false),
    urgencyEnabled:typeof (a.urgencyEnabled??p.urgency?.enabled)==='boolean'?(a.urgencyEnabled??p.urgency.enabled):null,
    weekStart:pick(a.weekStart??p.calendar?.weekStart,['sunday','monday','system'],'system')==='sunday'?0:
      (a.weekStart??p.calendar?.weekStart)==='monday'?1:zoneWeekStart(),
    dateTimeFormat:pick(a.timeFormat,['12h','24h','system'],'system'),
    sortMode:pick(a.sortMode,['upcoming-first','manual'],'upcoming-first')};
}
module.exports={parse,layoutFor,configure,registry,original,editions,presets,reference,traversal};
