const {day:DAY,minute:MINUTE} = require('./units');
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

module.exports = { DAY, HOUR, MINUTE, pad, civilMs, civilParts, parseCivil, parseExact, dayIndex, isoDate, deviceZone, timezone, zoneClock };
