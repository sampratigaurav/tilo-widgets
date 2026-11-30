const {day:DAY,minute:MINUTE} = require('../calendar/engine');
const HOUR = 60*MINUTE;
const pad = value => String(value).padStart(2,'0');

function civilMs(year,month,day=1) {
  const date=new Date(0);
  date.setUTCFullYear(year,month-1,day);
  return +date;
}
function civilParts(value) {
  const d=new Date(value);
  return {year:d.getUTCFullYear(),month:d.getUTCMonth()+1,day:d.getUTCDate(),
    hour:d.getUTCHours(),minute:d.getUTCMinutes(),second:d.getUTCSeconds()};
}
function parseCivil(value) {
  const m=typeof value==='string'&&/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(value);
  if(!m)return null;
  const [year,month,day,hour=0,minute=0,second=0]=m.slice(1).map(v=>v===undefined?0:Number(v));
  if(year<1||month<1||month>12||day<1||day>31||hour>23||minute>59||second>59)return null;
  const date=civilMs(year,month,day);
  if(civilParts(date).day!==day)return null;
  return date+hour*HOUR+minute*MINUTE+second*1000;
}
const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
function timezone(name) {
  try { return Intl.DateTimeFormat('en',{timeZone:name}).resolvedOptions().timeZone; }
  catch { return null; }
}
const formatters=new Map();
function zoneClock(zone) {
  if(!formatters.has(zone)){
    const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:zone,calendar:'gregory',numberingSystem:'latn',
      year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric',hourCycle:'h23'});
    formatters.set(zone,fmt);
  }
  const fmt=formatters.get(zone);
  const stamp=instant=>{
    const fields=Object.fromEntries(fmt.formatToParts(instant).map(p=>[p.type,+p.value]));
    return civilMs(fields.year,fields.month,fields.day)+fields.hour*HOUR+fields.minute*MINUTE+fields.second*1000;
  };
  return {
    stamp,
    resolve(value,policies={}){
      if(!Number.isFinite(value))return null;
      const offsets=new Set([-2,-1,0,1,2].map(i=>{
        const probe=value+i*DAY;
        return stamp(probe)-probe;
      }));
      const candidates=[...offsets].map(offset=>value-offset).sort((a,b)=>a-b);
      const exact=candidates.filter(probe=>stamp(probe)===value);
      if(exact.length)return policies.ambiguousTime==='later'?exact.at(-1):exact[0];
      if(policies.nonexistentTime==='reject')return null;
      const after=candidates.filter(probe=>stamp(probe)>value).sort((a,b)=>stamp(a)-stamp(b));
      return after[0]??null;
    },
  };
}
function parseExact(value,clock,rules) {
  if(typeof value!=='string')return null;
  const absolute=/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?)(?:\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if(absolute)return parseCivil(absolute[1])!==null&&Number.isFinite(Date.parse(value))?Date.parse(value):null;
  return value.includes('T')?clock.resolve(parseCivil(value),rules):null;
}
const dayIndex = value => Math.floor(value/DAY);
const isoDate = value => new Date(value).toISOString().slice(0,10);

function civilOccurrence(anchor,index,r) {
  if(index===0)return anchor;
  if(r.type==='weekly')return anchor+index*r.interval*7*DAY;
  const p=civilParts(anchor);
  const offset=(r.type==='monthly'?index*r.interval:12*index*r.interval)+p.month-1;
  const month=offset%12+1,year=p.year+Math.floor(offset/12);
  if(year>9999)return null;
  const last=civilParts(civilMs(year,month+1,0)).day;
  const time=anchor-dayIndex(anchor)*DAY;
  if(r.type==='annual'&&p.month===2&&p.day===29&&last<29){
    if(r.leapDayPolicy==='leap-years-only')return null;
    if(r.leapDayPolicy==='march-1')return civilMs(year,3,1)+time;
  }
  if(r.type==='monthly'&&p.day>last&&r.missingMonthDay==='skip')return null;
  return civilMs(year,month,Math.min(p.day,last))+time;
}
function occurrences(now,target,anchor,clock,r,dateOnly,reachedMs) {
  if(r.type==='none')return {previous:null,current:target,localTarget:anchor};
  if(r.type==='custom-interval'){
    const span=r.interval*DAY;
    const i=Math.max(0,Math.ceil((now-target-reachedMs+1)/span));
    return {previous:i?target+(i-1)*span:null,current:target+i*span};
  }
  const local=clock.stamp(now);
  const a=civilParts(anchor),b=civilParts(local);
  const months=(b.year-a.year)*12+b.month-a.month;
  const distance=r.type==='weekly'?(local-anchor)/(7*DAY):months/(r.type==='annual'?12:1);
  const center=Math.max(0,Math.floor(distance/r.interval));
  function at(i){
    const value=civilOccurrence(anchor,i,r);
    if(value===null)return null;
    const date=i===0&&value===clock.stamp(target)?target:clock.resolve(value,r);
    if(date===null)return null;
    const until=dateOnly?clock.resolve((dayIndex(value)+1)*DAY):date+reachedMs;
    return {date,until,value};
  }
  let previous=null;
  // Search from the vicinity of the original anchor, including skipped month and leap-day cases.
  for(let i=center-2,steps=0; i<center+4800&&steps<4802; i++,steps++){
    if(i<0)continue;
    const candidate=at(i);
    if(!candidate)continue;
    if(candidate.until<=now){previous=candidate.date;continue;}
    if(previous===null){
      for(let j=i-1;j>=0&&i-j<=4800;j--){
        const before=at(j);
        if(before){previous=before.date;break;}
      }
    }
    return {previous,current:candidate.date,localTarget:candidate.value};
  }
  return {previous,current:null};
}
module.exports={DAY,HOUR,MINUTE,pad,civilMs,civilParts,parseCivil,parseExact,dayIndex,isoDate,deviceZone,timezone,zoneClock,civilOccurrence,occurrences};
