const { resolveTheme } = require('../../themes/resolver');
const { owns: hasTheme } = require('../../themes/contract');
const { original, editions, presets } = require('../../themes/original');
const { reference } = require('../../rendering/frames');
const {traversal} = require('../../components/matrix');

const targets = {'new-moon':0, 'first-quarter':90, 'full-moon':180, 'last-quarter':270};
const accents = {'new-moon':'#888888', 'first-quarter':'#C7B5FF', 'full-moon':'#FFB45E', 'last-quarter':'#BEDCFF'};
const moduleTypes = ['illumination','lunar-age','cycle-progress','next-full-moon','current-phase','next-new-moon',
  'next-first-quarter','next-last-quarter','waxing-waning','phase-longitude','distance','lunation-duration'];
const resolutions = [11,15,21,31,33,41];
const families = {
  medium: ['luna','orbital','phases','terminator','selene','eclipse','lunation','observatory'],
  small: ['luna-mini','crescent','orbit-mini','phase-mini','full-moon','lunar-age','halo','monolith'],
};
const diskSizes = {luna:21, orbital:21, terminator:33, selene:21, eclipse:21, observatory:21,
  'luna-mini':21,crescent:31,'orbit-mini':21,halo:21};
const pureLayouts = ['luna','orbital','terminator','eclipse','lunation','luna-mini','crescent','orbit-mini','halo','monolith'];
const layouts = Object.fromEntries(Object.entries(families).flatMap(([family,keys]) => keys.map((key,index) => [key,{
  family, id:'TM-'+family[0].toUpperCase()+'0'+(index+1), disk:diskSizes[key], pure:pureLayouts.includes(key),
  minutes:['terminator','crescent','halo'].includes(key)?60:['selene','observatory','full-moon'].includes(key)?15:30,
}])));

const has = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
function configure(input, family, catalog) {
  let p = input;
  let setupError = false;
  if (typeof p === 'string' && p.trim()) {
    if (has(layouts,p.trim())) p = {layout:p.trim()};
    else try {
      p = JSON.parse(p);
      setupError = !p || typeof p !== 'object' || Array.isArray(p);
    } catch { p = {}; setupError = true; }
  }
  if (!p || typeof p !== 'object' || Array.isArray(p)) p = {};
  const theme = resolveTheme(hasTheme(p, 'theme') ? p.theme : undefined, catalog);
  const { editions, presets, tokens } = theme;
  const key = typeof p.layout === 'string' ? p.layout : p.layout?.selected;
  family = has(families,family) ? family : has(layouts,key) ? layouts[key].family : 'medium';
  const layout = has(layouts,key) && layouts[key].family === family ? key : families[family][0];
  const spec = layouts[layout];
  const a = {...p.appearance,...p.astronomy,...p.lunarDisk,...p.matrix,...p.formatting,...p.content,...p};
  const pick = (v,values,fallback) => values.includes(v) ? v : fallback;
  const flag = (v,fallback=true) => typeof v === 'boolean' ? v : fallback;
  const num = (v,min,max,fallback) => Number.isFinite(v) ? Math.max(min,Math.min(max,v)) : fallback;
  const hex = (v,fallback) => typeof v === 'string' && /^#[a-f0-9]{6}$/i.test(v) ? v : fallback;
  const palette = pick(a.palette,Object.keys(editions),'white');
  const preset = pick(a.preset,Object.keys(presets),'soft-glow');
  const orientation = pick(a.orientation,['northern-style','southern-style','custom'],'northern-style');
  const experimental = a.enableExperimentalResolutions === true;
  const moduleSelection = a.modules ?? p.observatory?.modules;
  const ringDefault = layout === 'halo' ? 'decorative' : ['eclipse','orbital','orbit-mini'].includes(layout) ? 'cycle' : 'hidden';
  return {themeId:theme.id,theme,
    family,layout,setupError,palette,preset,referenceSize:reference[family],color:editions[palette],
    brightness:num(a.brightness,0.2,1,presets[preset].brightness),glow:num(a.glow??a.glowIntensity,0,1,presets[preset].glow),
    roundness:num(a.roundness??a.cornerRadiusRatio,0,0.5,tokens.roundness),
    provider:pick(a.provider,['ephemeris','mean-cycle'],'ephemeris'),allowFallback:flag(a.allowFallback),
    resolution:spec.disk ? pick(a.resolution,experimental ? resolutions : resolutions.slice(0,-1),spec.disk) : null,
    enableExperimentalResolutions:experimental,orientation,rotation:orientation==='custom'?num(a.rotation,0,360,0):orientation==='southern-style'?180:0,
    shadowMode:pick(a.shadowMode,['matrix','earthshine','hidden'],layout==='crescent'?'hidden':'matrix'),
    fractionalEdges:flag(a.fractionalEdges),showNewMoonOutline:flag(a.showNewMoonOutline,false),
    fractionalFill:flag(a.fractionalFill),fillDirection:pick(a.fillDirection,traversal,'horizontal'),
    ringMode:pick(a.ringMode??p.halo?.mode,['cycle','decorative','hidden'],ringDefault),
    ringDirection:pick(a.ringDirection??p.orbit?.direction,['clockwise','counterclockwise'],'clockwise'),
    haloColor:hex(a.haloColor??p.halo?.color,'#BEDCFF'),haloOpacity:num(a.haloOpacity??p.halo?.opacity,0,1,0.65),
    showCurrentPosition:flag(a.showCurrentPosition??p.orbit?.showCurrentPosition??p.curve?.showCurrentPosition),
    showEventMarkers:flag(a.showEventMarkers??p.curve?.showEventMarkers),
    showPhaseLabels:flag(a.showPhaseLabels??p.phaseSequence?.showPhaseLabels),
    highlightCurrentPhase:flag(a.highlightCurrentPhase??p.phaseSequence?.highlightCurrentPhase),
    phaseArrangement:pick(a.phaseArrangement,['row','grid'],'row'),
    eventTarget:pick(a.eventTarget??p.countdown?.target,Object.keys(targets),'full-moon'),
    modules:moduleTypes.slice(0,4).map((fallback,i)=>pick(moduleSelection?.[i],moduleTypes,fallback)),
    adaptiveUnits:flag(a.adaptiveUnits??p.countdown?.adaptiveUnits),showLeadingZeros:flag(a.showLeadingZeros??p.countdown?.showLeadingZeros),
    illuminationPrecision:pick(a.illuminationPrecision,[0,1],0),agePrecision:pick(a.agePrecision,[0,1],1),
    cyclePrecision:pick(a.cyclePrecision,[0,1],1),numericStyle:pick(a.numericStyle,['monospace','matrix'],'monospace'),
    timezone:typeof a.timezone==='string'?a.timezone.slice(0,80):'device',
    locale:typeof a.locale==='string' && a.locale!=='system'?a.locale.slice(0,30):undefined,
    timeFormat:String(a.timeFormat).startsWith('12')?'12h':'24h',
    showHeader:flag(a.showHeader),showFooter:flag(a.showFooter),showPhaseName:flag(a.showPhaseName),
    showIllumination:flag(a.showIllumination),showLunarAge:flag(a.showLunarAge),showProviderStatus:flag(a.showProviderStatus),
    showEstimateLabel:flag(a.showEstimateLabel),showInactivePixels:flag(a.showInactivePixels),
    showBranding:flag(a.showBranding??p.branding?.visible,false),
    pureDisplay:spec.pure && flag(a.pureDisplay,['crescent','halo'].includes(layout)),demo:a.demo===true,
  };
}
module.exports = {configure,layouts,original,editions,presets,reference,resolutions,targets,accents,moduleTypes,traversal};
