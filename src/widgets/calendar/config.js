const { resolveTheme } = require('../../themes/resolver');
const { owns: hasTheme } = require('../../themes/contract');
const { original, editions, presets } = require('../../themes/original');
const reference = { small:[158,158],medium:[338,158],large:[338,354] };
const defaults = { small:'date',medium:'signature',large:'command' };
const families = {
  small: ['date','pocket','mosaic-mini','next','week-mini','load-mini'],
  medium: ['signature','agenda','timeline','mosaic','weekline','horizon'],
  large: ['command','planner','chronicle','rhythm','orbit','observatory'],
};
const required = {next:1,'load-mini':15,agenda:15,timeline:5,horizon:1,planner:5,rhythm:15,observatory:15};
const layouts = Object.fromEntries(Object.entries(families).flatMap(([family,names]) =>
  names.map((name,i)=>[name,{family,id:'TC-'+family[0].toUpperCase()+'0'+(i+1),
    access:name==='date'?'none':required[name]?'required':'optional', minutes:required[name] || 15}])));

const metricNames = {
  'today-event-count':'EVENTS TODAY','today-occupied-duration':'OCCUPIED TIME','weekly-event-count':'WEEK EVENTS',
  'working-window-occupancy':'BUSY / WINDOW','working-window-free':'FREE / WINDOW',
  'weekly-occupied-duration':'WEEK OCCUPIED','month-event-days':'MONTH EVENT DAYS','next-countdown':'NEXT EVENT IN',
};
const own = (obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
const asObject = value=>value && typeof value==='object' && !Array.isArray(value)?value:{};
const accountId = value=>typeof value==='string' && /^[a-zA-Z0-9_-]{1,32}$/.test(value)?value:'default';
function read(input) {
  if (typeof input !== 'string') return asObject(input);
  const param = input.trim();
  if (own(layouts,param)) return {layout:param};
  try { return asObject(JSON.parse(param)); } catch { return {}; }
}
function configure(input, family, saved = {}, catalog) {
  const p=read(input);
  const theme = resolveTheme(hasTheme(p, 'theme') ? p.theme : undefined, catalog);
  const { editions, presets, tokens } = theme;
  const raw={...asObject(p.appearance),...asObject(p.matrix),...asObject(p.calendar),...asObject(p.events),
    ...asObject(p.schedule),...asObject(p.countdown),...asObject(p.orbit),...asObject(p.analytics),
    ...asObject(p.privacy),...asObject(p.content),...p};
  const layoutKey=typeof p.layout==='string'?p.layout:asObject(p.layout).selected;
  family=own(defaults,family)?family:own(layouts,layoutKey)?layouts[layoutKey].family:'small';
  const layout=own(layouts,layoutKey)&&layouts[layoutKey].family===family?layoutKey:defaults[family];
  const spec=layouts[layout];
  const pick=(value,values,fallback)=>values.includes(value)?value:fallback;
  const int=(value,low,high,fallback)=>Number.isInteger(value)?Math.min(high,Math.max(low,value)):fallback;
  const decimal=(value,min,max,fallback)=>Number.isFinite(value)?Math.min(max,Math.max(min,value)):fallback;
  const flag=(key,fallback=true)=>typeof raw[key]==='boolean'?raw[key]:fallback;
  const palette=own(editions,raw.palette)?raw.palette:'white';
  const preset=own(presets,raw.preset)?raw.preset:'soft-glow';
  const privacy=pick(raw.eventDetails ?? saved.eventDetails,['full','busy','hidden','date-only'],'busy');
  const selection=spec.access==='none'||privacy==='date-only'?'none':
    pick(raw.selectionMode ?? saved.selectionMode,['none','all','selected'],'none');
  const ids=raw.selectedCalendarIds ?? saved.selectedCalendarIds;
  const start=int(raw.startHour,0,23,8);
  const end=int(raw.endHour,start+1,24,Math.max(start+1,20));
  const dayFormat=pick(raw.timeFormat,['24-hour','12-hour','24h','12h'],'24-hour');
  const modules=Array.isArray(raw.modules)?raw.modules.filter(key=>own(metricNames,key)):[];
  return {themeId:theme.id,theme,
    layout,family,referenceSize:reference[family],profile:accountId(p.profile),
    palette,preset,color:editions[palette],glow:decimal(raw.glow ?? raw.glowIntensity,0,1,presets[preset].glow),
    brightness:decimal(raw.brightness,0.2,1,presets[preset].brightness),
    roundness:decimal(raw.roundness ?? raw.cornerRadiusRatio,0,0.5,tokens.roundness),
    timezone:typeof raw.timezone==='string'?raw.timezone.trim().slice(0,90)||'device':'device',
    locale:typeof raw.locale==='string'?raw.locale.trim().slice(0,50)||'system':'system',
    weekStart:pick(raw.weekStart,['sunday','monday'],['week-mini','weekline','rhythm','observatory'].includes(layout)?'monday':'sunday'),
    timeFormat:dayFormat.startsWith('12')?'12h':'24h',
    showLeadingZeros:flag('showLeadingZeros'), showWeekNumbers:flag('showWeekNumbers', false),
    highlightToday:flag('highlightToday'),showAdjacentMonthDates:flag('showAdjacentMonthDates',false),
    showEventIndicators:flag('showEventIndicators'),weekendStyle:pick(raw.weekendStyle,['standard','dim'],'standard'),
    progressMode:pick(raw.progressMode,['calendar-date','continuous'],'calendar-date'),
    densityMode:pick(raw.densityMode ?? asObject(p.density).mode,['progress','event-count','occupied-duration','binary'],'progress'),
    selectionMode:selection,selectedCalendarIds:Array.isArray(ids)?[...new Set(ids.filter(id=>typeof id==='string'&&id.length>0&&id.length<300))].slice(0,100):[],
    eventDetails:privacy,completedEvents:pick(raw.completedEvents,['hide','dim','show'],'hide'),
    includeAllDay:flag('includeAllDay'),separateAllDayEvents:flag('separateAllDayEvents'),
    eventColorMode:pick(raw.eventColorMode ?? raw.colorMode,['tilo','native'],'tilo'),
    upcomingHorizonDays:int(raw.upcomingHorizonDays,1,7,7),maximumAgendaRows:int(raw.maximumAgendaRows,1,4,4),
    preferOngoingEvent:flag('preferOngoingEvent')&&flag('switchToOngoing'),showOverflowIndicator:flag('showOverflowIndicator'),
    startHour:start,endHour:end,intervalMinutes:pick(raw.intervalMinutes,[30,60],60),
    excludeFreeEventsFromOccupancy:flag('excludeFreeEventsFromOccupancy'),
    excludeAllDayFromOccupancy:flag('excludeAllDayFromOccupancy'),
    showCurrentTimeMarker:flag('showCurrentTimeMarker'),showContinuationIndicators:flag('showContinuationIndicators'),
    adaptiveUnits:flag('adaptiveUnits'),countdownPrecision:pick(raw.countdownPrecision,['minutes','seconds'],'minutes'),
    progressWindowMinutes:int(raw.progressWindowMinutes,15,1440,180),
    showDateLabels:flag('showDateLabels'),showEventRing:flag('showEventRing'),showNextEvent:flag('showNextEvent'),
    modules:[...new Set([...modules,...Object.keys(metricNames)])].slice(0,4),
    pureDisplay:['mosaic-mini','mosaic','orbit'].includes(layout)&&flag('pureDisplay',false),
    showInactivePixels:flag('showInactivePixels'),showHeader:flag('showHeader'),showFooter:flag('showFooter'),
    showYear:flag('showYear'),showWeekday:flag('showWeekday'),
    demo:p.demo===true,
  };
}
module.exports={ configure,read,layouts,reference,original,editions,presets,metricNames,accountId };
