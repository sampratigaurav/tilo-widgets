const civil = require('../../core/civil-time');
const { DAY, civilMs, civilParts, dayIndex } = civil;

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
module.exports = { ...civil, civilOccurrence, occurrences };
