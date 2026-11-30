const { resolveTheme } = require('../../themes/resolver');
const { owns: hasTheme } = require('../../themes/contract');
const { original, editions, presets } = require('../../themes/original');
const { reference } = require('../../rendering/frames');
const families={medium:['continuum','meridian','hourglass','horizon','duality','awake','grid-144','pulse'],
  small:['percent','orbit-mini','mosaic-mini','remaining','sand','awake-mini','stack','quadrant']};
const pure=['meridian','hourglass','horizon','grid-144','pulse','orbit-mini','mosaic-mini','sand','stack','quadrant'];
const matrices={'continuum':96,'grid-144':144,'mosaic-mini':96,'awake-mini':16};
const layouts=Object.fromEntries(Object.entries(families).flatMap(([family,keys])=>keys.map((name,i)=>[
  name,{family,id:'TD-'+family[0].toUpperCase()+'0'+(i+1),pure:pure.includes(name),matrix:matrices[name],
    waking:['awake','awake-mini'].includes(name)},
])));
const { traversal } = require('../../components/matrix');
const modes=['full-day','waking-hours','working-hours','custom'];
const supported=[24,48,96,144,288,1440];
const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
const object=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};

function configure(input,family, catalog){
  let p=input;
  if(typeof p==='string'){
    const k=p.trim();
    if(own(layouts,k))p={layout:k};
    else try{p=JSON.parse(k);}catch{p={};}
  }
  p=object(p);
  const theme = resolveTheme(hasTheme(p, 'theme') ? p.theme : undefined, catalog);
  const { editions, presets, tokens } = theme;
  const raw={...object(p.appearance),...object(p.matrix),...object(p.time),
    ...object(p.progress),...object(p.duration),...object(p.horizon),...object(p.hourglass),...object(p.content),...p};
  const requested=typeof p.layout==='string'?p.layout:object(p.layout).selected;
  family=own(families,family)?family:own(layouts,requested)?layouts[requested].family:'medium';
  const layout=own(layouts,requested)&&layouts[requested].family===family?requested:families[family][0];
  const spec=layouts[layout];
  const pick=(value,options,fallback)=>options.includes(value)?value:fallback;
  const flag=(key,fallback=true)=>typeof raw[key]==='boolean'?raw[key]:fallback;
  const number=(value,min,max,fallback)=>Number.isFinite(value)?Math.min(max,Math.max(min,value)):fallback;
  const text=(key,fallback)=>typeof raw[key]==='string'?raw[key].trim().slice(0,80):fallback;
  const preset=own(presets,raw.preset)?raw.preset:'soft-glow';
  const palette=own(editions,raw.palette)?raw.palette:'white';
  const mode=pick(raw.timeMode??raw.mode,modes,spec.waking?'waking-hours':'full-day');
  const resolution=spec.matrix&&spec.matrix!==16&&supported.includes(raw.resolution)&&
    (raw.resolution!==288||family==='medium')&&
    (raw.resolution!==1440||family==='medium'&&raw.enableExperimentalResolutions===true)?raw.resolution:spec.matrix||null;
  const choices=layout==='awake-mini'?traversal.slice(0,4):traversal;
  return {themeId:theme.id,theme,
    layout,family,palette,preset,color:editions[palette],referenceSize:reference[family],mode,
    timezone:text('timezone','device')||'device',locale:'en-GB',
    timeFormat:String(raw.timeFormat).startsWith('12')?'12h':'24h',
    wakeTime:text('wakeTime','07:00'),bedTime:text('bedTime','23:00'),
    workStart:text('workStart','09:00'),workEnd:text('workEnd','18:00'),
    customStart:text('customStart','09:00'),customEnd:text('customEnd','21:00'),
    overnightGapState:pick(raw.overnightGapState,['complete','waiting'],'complete'),
    showNextWindowStart:flag('showNextWindowStart'),
    direction:pick(raw.direction,['elapsed','remaining'],'elapsed'),
    resolution,enableExperimentalResolutions:flag('enableExperimentalResolutions',false),
    fillDirection:pick(raw.fillDirection,choices,'horizontal'),
    percentagePrecision:pick(raw.percentagePrecision,[0,1],spec.waking?1:0),
    fractionalFill:flag('fractionalFill'),showCurrentInterval:flag('showCurrentInterval'),
    adaptiveUnits:flag('adaptiveUnits'),showLeadingZeros:flag('showLeadingZeros'),
    showMinutes:flag('showMinutes'),showInactivePixels:flag('showInactivePixels'),
    orbitDirection:pick(raw.orbitDirection??object(p.orbit).direction,['clockwise','counterclockwise'],'clockwise'),
    barDirection:pick(raw.barDirection,['forward','reverse'],'forward'),
    stackDirection:pick(raw.stackDirection,['bottom-up','top-down'],'bottom-up'),
    showCenterMetric:flag('showCenterMetric',object(p.orbit).showCenterMetric!==false),
    showNeckPixel:flag('showNeckPixel'),showAxisLabels:flag('showAxisLabels'),
    showArcGuide:flag('showArcGuide'),continuousPositionMarker:flag('continuousPositionMarker'),
    showCurrentPhase:flag('showCurrentPhase',object(p.phases).showCurrentPhase!==false),
    useEqualCustomWindowPhases:flag('useEqualCustomWindowPhases',object(p.phases).useEqualCustomWindowPhases!==false),
    phases:Array.isArray(raw.phaseDefinitions)?raw.phaseDefinitions:Array.isArray(p.phases)?p.phases:object(p.phases).definitions,
    glow:number(raw.glow??raw.glowIntensity,0,1,presets[preset].glow),
    brightness:number(raw.brightness,0.2,1,presets[preset].brightness),
    roundness:number(raw.roundness??raw.cornerRadiusRatio,0,0.5,tokens.roundness),
    showHeader:flag('showHeader'),showFooter:flag('showFooter'),showCurrentTime:flag('showCurrentTime'),
    showElapsedTime:flag('showElapsedTime'),showRemainingTime:flag('showRemainingTime'),
    showPercentage:flag('showPercentage'),showIntervalCount:flag('showIntervalCount'),
    showIntervalDuration:flag('showIntervalDuration'),pureDisplay:spec.pure&&flag('pureDisplay',false),
    brandTiles:layout==='quadrant'&&flag('brandTiles',false),demo:raw.demo===true,
  };
}
module.exports={configure,layouts,original,editions,presets,reference,modes,traversal,supported};
