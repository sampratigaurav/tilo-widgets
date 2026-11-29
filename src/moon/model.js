const {targets,layouts} = require('./config');
const {clamp} = require('../calendar/engine');

const DAY = 86400000;
const LUNATION = 29.530588;
const EPOCH = Date.parse('2024-04-08T18:21:00Z'); // U.S. Naval Observatory, UTC.
const REACHED = 60000;
const phaseNames = ['new-moon','waxing-crescent','first-quarter','waxing-gibbous','full-moon','waning-gibbous','last-quarter','waning-crescent'];
const mod = (value,period) => ((value%period)+period)%period;
const meanLight = p => (1-Math.cos(2*Math.PI*p))/2;
const demoTime = age => EPOCH+Math.round(age*DAY);

function classify(value) {
  const longitudeDeg = mod(value,360);
  const index = Math.floor((longitudeDeg+22.5)/45)%8;
  return {longitudeDeg,index,name:phaseNames[index],waxing:longitudeDeg>0&&longitudeDeg<180,waning:longitudeDeg>180};
}
function cycleAt(now,previous,next) {
  if (![now,previous,next].every(Number.isFinite)||now<previous||now>=next) throw Error('Invalid lunar boundaries');
  return {ageDays:(now-previous)/DAY,durationDays:(next-previous)/DAY,progress:(now-previous)/(next-previous),
    previousNewMoonMs:previous,nextNewMoonMs:next};
}
function eventAt(now,previous,next) {
  if (![previous,next].every(Number.isFinite)||previous>now||now>=next) throw Error('Invalid event boundaries');
  const reached = now-previous<REACHED;
  return {previous,next,reached,timestamp:reached?previous:next,remaining:reached?0:next-now,progress:reached?1:clamp((now-previous)/(next-previous))};
}
function snapshot(now,provider,version,phase,cycle,events,distanceKm,boundary,illustrative) {
  return {
    widget:'moon',version:'1.0.0',provider,phase,cycle,events,physical:{distanceKm},
    metadata:{estimated:provider==='mean-cycle',isIllustrative:illustrative,observerLocationRequired:false,
      providerVersion:version,calculatedAtMs:now,available:{phase:true,cycle:true,events:true,distance:Number.isFinite(distanceKm)}},
    categoryBoundary:boundary,
  };
}
function meanModel(now,illustrative=false) {
  if (!Number.isFinite(now)) throw Error('Invalid timestamp');
  const length = LUNATION*DAY;
  const index = Math.floor((now-EPOCH)/length);
  const start = EPOCH+index*length;
  const cycle = cycleAt(now,start,EPOCH+(index+1)*length);
  const phase = {...classify(cycle.progress*360),illuminatedFraction:meanLight(cycle.progress)};
  const events = Object.fromEntries(Object.entries(targets).map(([key,angle])=>{
    const offset = angle/360;
    const k = Math.floor((now-EPOCH)/length-offset);
    let last = EPOCH+(k+offset)*length;
    let next = EPOCH+(k+1+offset)*length;
    if (last>now) { next=last; last-=length; }
    if (next<=now) { last=next; next+=length; }
    return [key,eventAt(now,last,next)];
  }));
  const angle = mod(phase.index*45+22.5-phase.longitudeDeg,360);
  return snapshot(now,'mean-cycle','1',phase,cycle,events,null,now+angle/360*length,illustrative);
}
function unavailable(now) {
  return {provider:'unavailable',phase:null,cycle:null,events:{},physical:{distanceKm:null},
    metadata:{estimated:false,isIllustrative:false,observerLocationRequired:false,calculatedAtMs:now,
      available:{phase:false,cycle:false,events:false,distance:false}}};
}
function countdown(ms,adaptive=true) {
  if (!Number.isFinite(ms)) return {text:'UNAVAILABLE'};
  if (ms<=0) return {text:'NOW'};
  if (ms>=DAY || !adaptive) {
    const hours = Math.ceil(ms/3600000);
    return {value:Math.floor(hours/24),unit:'DAYS',secondary:hours%24,secondaryUnit:'H'};
  }
  const minutes = Math.ceil(ms/60000);
  if (ms<3600000) return {value:minutes,unit:'MINUTES'};
  return {value:Math.floor(minutes/60),unit:'HOURS',secondary:minutes%60,secondaryUnit:'M'};
}
function visibleTargets(o) {
  if (['selene','full-moon'].includes(o.layout)) return [o.eventTarget];
  return o.layout==='observatory' ? o.modules.filter(key=>key.startsWith('next-')).map(key=>key.slice(5)) : [];
}
function refreshDate(now,model,o) {
  const times = [now+layouts[o.layout].minutes*60000,model.categoryBoundary,model.cycle?.nextNewMoonMs];
  const visible = visibleTargets(o);
  for (const [key,event] of Object.entries(model.events)) {
    times.push(event.next);
    if (event.reached && visible.includes(key)) times.push(event.previous+REACHED);
    if (!event.reached && visible.includes(key) && event.remaining<=DAY) {
      times.push(now+(event.remaining<=3600000?1:5)*60000);
    }
  }
  return new Date(Math.ceil(Math.min(...times.filter(t=>Number.isFinite(t)&&t>now))));
}
function curveSamples(start,end,count,illumination) {
  if (!(end>start)||!Number.isInteger(count)||count<2) throw Error('Invalid curve');
  return Array.from({length:count},(_,i)=>{
    const position = i/(count-1);
    const timestamp = start+(end-start)*position;
    return {position,timestamp,illumination:illumination(timestamp,position)};
  });
}
module.exports = {DAY,LUNATION,EPOCH,REACHED,phaseNames,classify,cycleAt,eventAt,snapshot,meanModel,unavailable,
  countdown,refreshDate,curveSamples,meanLight,demoTime};
