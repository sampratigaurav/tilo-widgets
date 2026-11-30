const astronomy = require('./vendor/astronomy');
const {targets} = require('./config');
const {DAY,REACHED,classify,cycleAt,eventAt,snapshot,meanModel,unavailable,curveSamples,meanLight,demoTime} = require('./model');

const VERSION = '2.1.19';
let cachedCurve;
function search(api,angle,now,direction) {
  const date = api.SearchMoonPhase(angle,new Date(now),40*direction)?.date;
  const time = date?.getTime();
  if (!Number.isFinite(time) || (time-now)*direction<0 || Math.abs(time-now)>40*DAY) throw Error('Missing lunar event');
  return time;
}
function canonicalEvent(api,angle,approximate) {
  const anchor = (Math.floor(approximate/DAY)-2)*DAY;
  return search(api,angle,anchor,1);
}
function lightAt(api,time) {
  const light = api.Illumination(api.Body.Moon,new Date(Math.round(time)));
  if (!Number.isFinite(light.phase_fraction)||light.phase_fraction<0||light.phase_fraction>1) throw Error('Invalid illumination');
  return light;
}
function ephemeris(now,api=astronomy) {
  const longitude = api.MoonPhase(new Date(now));
  if (!Number.isFinite(longitude)||longitude<0||longitude>=360) throw Error('Invalid lunar longitude');
  const phase = classify(longitude);
  const light = lightAt(api,now);
  const events = Object.fromEntries(Object.entries(targets).map(([key,angle])=>{
    // Use fixed UTC anchors to keep the same event instant across renders and curve cache keys.
    const near = canonicalEvent(api,angle,search(api,angle,now-REACHED,1));
    const previous = near<=now ? near : canonicalEvent(api,angle,search(api,angle,near-DAY,-1));
    const next = near>now ? near : canonicalEvent(api,angle,search(api,angle,near+DAY,1));
    return [key,eventAt(now,previous,next)];
  }));
  const newMoon = events['new-moon'];
  const cycle = cycleAt(now,newMoon.previous,newMoon.next);
  const distance = light.geo_dist*api.KM_PER_AU;
  const boundary = search(api,(phase.index*45+22.5)%360,now,1);
  return snapshot(now,'ephemeris',VERSION,{...phase,illuminatedFraction:light.phase_fraction},cycle,events,
    Number.isFinite(distance)&&distance>0?distance:null,boundary,false);
}
function addCurve(model,api) {
  const start = model.cycle.previousNewMoonMs;
  const end = model.cycle.nextNewMoonMs;
  const key = [model.provider,model.metadata.providerVersion,start,end].join('/');
  if (api===astronomy && cachedCurve?.key===key) return {...model,curve:cachedCurve.points};
  const points = curveSamples(start,end,121,(time,p)=>model.provider==='ephemeris'?lightAt(api,time).phase_fraction:meanLight(p));
  if (api===astronomy) cachedCurve={key,points};
  return {...model,curve:points};
}
function readMoon(now,o,api=astronomy) {
  if (o.demo) {
    const m=meanModel(demoTime(10.2),true);
    return o.layout==='lunation'?addCurve(m,api):m;
  }
  try {
    const m = o.provider==='mean-cycle'?meanModel(now):ephemeris(now,api);
    return o.layout==='lunation'?addCurve(m,api):m;
  } catch {
    if (o.provider==='ephemeris' && o.allowFallback && Number.isFinite(now)) {
      const m=meanModel(now);
      return o.layout==='lunation'?addCurve(m,api):m;
    }
    return unavailable(now);
  }
}
module.exports = {readMoon,ephemeris,VERSION};
