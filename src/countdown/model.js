const {clamp} = require('../calendar/engine');
const {DAY,HOUR,MINUTE,pad,parseCivil,parseExact,dayIndex,isoDate,deviceZone,timezone,zoneClock,occurrences,civilParts,civilMs}=require('./time');
const icons=require('./icons');

const categories={general:'white',birthday:'lavender',anniversary:'crimson',travel:'ice-blue',graduation:'white',
  launch:'phosphor',exam:'amber',fitness:'phosphor',wedding:'lavender'};
const has=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
const pick=(value,choices,fallback)=>choices.includes(value)?value:fallback;
const int=(value,min,max,fallback)=>Number.isInteger(value)&&value>=min&&value<=max?value:fallback;
const text=(value,max=80)=>typeof value==='string'?value.trim().slice(0,max):'';
const idPattern=/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;
const validId=id=>typeof id==='string'&&idPattern.test(id);
const hex=(value)=>typeof value==='string'&&/^#[a-f0-9]{6}$/i.test(value)?value:null;

function validateEvent(input,zone=deviceZone()){
  if(!input||!validId(input.id)||!text(input.title))throw Error('Each event needs a valid ID and title.');
  const t=input.time||{},r=input.recurrence||{},c=input.completion||{},a=input.appearance||{},u=input.urgency||{};
  const kind=pick(t.kind,['exact-duration','calendar-date'],'exact-duration');
  const mode=pick(input.mode,['countdown','count-up','journey','recurring','deadline'],'countdown');
  const type=pick(r.type,['none','weekly','monthly','annual','custom-interval'],'none');
  if(type==='custom-interval'&&kind==='calendar-date')throw Error('Fixed elapsed recurrence requires exact time.');
  if(mode==='count-up'&&type!=='none')throw Error('Count-up requires a fixed anchor.');
  const eventZone=timezone(t.timezone==='device-at-creation'||!t.timezone?zone:t.timezone);
  if(!eventZone)throw Error('Invalid event timezone.');
  const recurrence={type,interval:int(r.interval,1,36500,1),anchorLocal:text(r.anchorLocal,25)||null,
    missingMonthDay:pick(r.missingMonthDay,['last-valid-day','skip'],'last-valid-day'),
    leapDayPolicy:pick(r.leapDayPolicy,['february-28','march-1','leap-years-only'],'february-28'),
    nonexistentTime:pick(r.nonexistentTime,['shift-forward','reject'],'shift-forward'),
    ambiguousTime:pick(r.ambiguousTime,['earlier','later'],'earlier'),
    journeyStartPolicy:pick(r.journeyStartPolicy,['explicit','previous-occurrence'],'explicit')};
  const clock=zoneClock(eventZone);
  const target=kind==='calendar-date'?dateValue(t.calendarTarget??t.target):parseExact(t.target,clock,recurrence);
  const start=kind==='calendar-date'?dateValue(t.calendarStart??t.start):parseExact(t.start,clock,recurrence);
  if(target===null||((t.calendarStart??t.start)&&start===null)||recurrence.anchorLocal&&parseCivil(recurrence.anchorLocal)===null){
    throw Error('DATE · check target, start or recurrence anchor.');
  }
  if(start!==null&&start>=target)throw Error('START? · start must precede target.');
  const behavior=pick(c.behavior,['show-completed','count-up','repeat','archive'],'show-completed');
  if((behavior==='repeat'||mode==='recurring')&&type==='none')throw Error('Choose a recurrence rule.');
  const approachingHours=int(u.approachingHours,1,8760,72),criticalHours=int(u.criticalHours,1,8760,24);
  if(criticalHours>approachingHours)throw Error('Critical threshold must be at or below approaching threshold.');
  const category=has(categories,input.category)?input.category:'general';
  const milestones=Array.isArray(input.milestones)?input.milestones.slice(0,30).map(m=>{
    const title=text(m?.title);
    if(!title)throw Error('Every milestone needs a title.');
    return {title,state:pick(m.state,['pending','active','completed'],'pending')};
  }):[];
  return {schemaVersion:1,id:input.id,title:text(input.title),category,icon:has(icons,input.icon)?input.icon:'calendar',
    mode,priority:int(input.priority,-999,999,0),time:{kind,timezone:eventZone,followDeviceTimezone:t.followDeviceTimezone===true,
      start:kind==='exact-duration'&&start!==null?t.start:null,target:kind==='exact-duration'?t.target:null,
      calendarStart:kind==='calendar-date'&&start!==null?isoDate(start):null,calendarTarget:kind==='calendar-date'?isoDate(target):null},
    recurrence,completion:{behavior,reachedWindowSeconds:int(c.reachedWindowSeconds,1,86400,60),archived:c.archived===true},
    appearance:{palette:pick(a.palette,['white','lavender','ice-blue','phosphor','amber','crimson'],null),iconColor:hex(a.iconColor)},
    urgency:{enabled:typeof u.enabled==='boolean'?u.enabled:null,approachingHours,criticalHours},
    milestones};
}
function dateValue(input){return typeof input==='string'&&input.length===10?parseCivil(input):null;}

function formatDuration(ms,countUp=false,precision='minute'){
  if(!Number.isFinite(ms)||ms<0)return null;
  const step=precision==='day'?DAY:precision==='hour'?HOUR:MINUTE;
  const total=(countUp?Math.floor(ms/step):Math.ceil(ms/step))*step/MINUTE;
  return {days:Math.floor(total/1440),hours:Math.floor(total/60)%24,minutes:total%60,total};
}
function visualDuration(ms,countUp=false,leading=true,adaptive=true){
  const value=formatDuration(ms,countUp);
  if(!value)return '—';
  const fmt=leading?pad:String;
  if(value.days||!adaptive)return fmt(value.days)+'D '+fmt(value.hours)+'H';
  if(value.hours)return fmt(value.hours)+'H '+fmt(value.minutes)+'M';
  return fmt(value.minutes)+'M';
}
function journeyAt(now,start,target){
  if(![now,start,target].every(Number.isFinite)||target<=start)return null;
  const durationMs=target-start,elapsedMs=Math.max(0,Math.min(durationMs,now-start));
  return {durationMs,elapsedMs,remainingMs:durationMs-elapsedMs,progress:elapsedMs/durationMs,remainingFraction:1-elapsedMs/durationMs};
}
function normalize(e,now,zone=deviceZone()){
  const t=e.time,r=e.recurrence,c=e.completion,clock=zoneClock(t.followDeviceTimezone?zone:t.timezone);
  const dateOnly=t.kind==='calendar-date';
  const anchorDate=dateOnly?parseCivil(t.calendarTarget):null;
  const originalTarget=dateOnly?clock.resolve(anchorDate):parseExact(t.target,clock,r);
  const explicit=dateOnly?clock.resolve(parseCivil(t.calendarStart)):parseExact(t.start,clock,r);
  const invalid=()=>({id:e.id,event:e,status:'unavailable',timezone:t.followDeviceTimezone?zone:t.timezone,
    targetMs:null,startMs:null,remainingMs:null,journey:null,calendarDaysRemaining:null,availability:{duration:false,journey:false,calendarDays:false}});
  if(!Number.isFinite(originalTarget)||!Number.isFinite(now))return invalid();
  const anchor=(r.type!=='none'?parseCivil(r.anchorLocal):null)??anchorDate??parseCivil(t.target)??clock.stamp(originalTarget);
  const occurrence=occurrences(now,originalTarget,anchor,clock,r,dateOnly,c.reachedWindowSeconds*1000);
  const target=occurrence.current;
  if(!Number.isFinite(target))return invalid();
  const today=dayIndex(clock.stamp(now)),targetDay=dayIndex(dateOnly?occurrence.localTarget:clock.stamp(target));
  let start=r.journeyStartPolicy==='previous-occurrence'?occurrence.previous:explicit;
  if(Number.isFinite(start)&&r.journeyStartPolicy==='explicit'&&r.type!=='none'&&target!==originalTarget){
    if(r.type==='custom-interval')start+=target-originalTarget;
    else {
      const anchorStart=dateOnly?parseCivil(t.calendarStart):parseCivil(t.start)??clock.stamp(explicit);
      start=clock.resolve(anchorStart+clock.stamp(target)-anchor,r);
    }
  }
  const boundary=dateOnly?clock.resolve((targetDay+1)*DAY):target+c.reachedWindowSeconds*1000;
  let status='active';
  if(c.archived)status='archived';
  else if(e.mode==='count-up')status=now<target?'not-started':'count-up';
  else if(dateOnly?today>=targetDay:now>=target){
    const reached=dateOnly?today===targetDay:now<boundary;
    status=reached?'reached':c.behavior==='archive'?'archived':c.behavior==='count-up'?'count-up':'completed';
  }
  else if(Number.isFinite(start)&&now<start)status='not-started';
  const remainingMs=Math.max(0,target-now);
  const elapsedSinceTargetMs=Math.max(0,now-target);
  const calendarDaysRemaining=dateOnly?Math.max(0,targetDay-today):null;
  const calendarDaysSince=dateOnly?Math.max(0,today-targetDay):null;
  const journey=journeyAt(now,start,target);
  return {id:e.id,event:e,status,targetMs:target,startMs:start,today,targetDay,timezone:t.followDeviceTimezone?zone:t.timezone,
    remainingMs,elapsedSinceTargetMs,journey,journeyProgress:journey?.progress??null,calendarDaysRemaining,calendarDaysSince,
    boundary,nextMidnight:clock.resolve((today+1)*DAY),availability:{duration:true,journey:!!journey,calendarDays:dateOnly}};
}
function urgency(m,o){
  if(!m||m.status!=='active'||!(o.urgencyEnabled??m.event.urgency.enabled??(o.layout==='deadline'||m.event.mode==='deadline')))return 'none';
  const {approachingHours,criticalHours}=m.event.urgency;
  const hours=m.remainingMs/HOUR;
  return hours<=criticalHours?'critical':hours<=approachingHours?'approaching':'none';
}
const compare=(a,b)=>a.targetMs-b.targetMs || a.event.priority-b.event.priority || (a.id>b.id?1:a.id<b.id?-1:0);
function upcoming(events,now,limit){
  return events.filter(e=>e.status!=='archived'&&e.event.mode!=='count-up'&&Number.isFinite(e.targetMs)&&e.targetMs>=now)
    .sort(compare).slice(0,limit);
}
function refreshDate(now,events,o){
  const times=[now+30*MINUTE];
  if(events.length)times.length=0;
  for(const m of events){
    if(m.status==='archived'||m.status==='unavailable')continue;
    const {remainingMs:r,targetMs:t,startMs:s,boundary,nextMidnight}=m;
    const minutes=m.status==='count-up'||m.status==='completed'?60:r>30*DAY?60:r>DAY?30:r>HOUR?5:1;
    times.push(now+minutes*MINUTE,t,s,boundary,nextMidnight);
    if(m.status==='count-up'&&m.calendarDaysSince===null){
      const showMinutes=['epoch','days','deadline','chronos','observatory','momentum'].includes(o.layout)||now-t<DAY;
      const unit=showMinutes?MINUTE:DAY;
      times.push(t+(Math.floor((now-t)/unit)+1)*unit);
    }
    if(o.urgencyEnabled??m.event.urgency.enabled??(o.layout==='deadline'||m.event.mode==='deadline')){
      times.push(t-m.event.urgency.approachingHours*HOUR,t-m.event.urgency.criticalHours*HOUR);
    }
    if(r>0){times.push(t-30*DAY,t-DAY,t-HOUR);}
  }
  const future=times.filter(t=>Number.isFinite(t)&&t>now);
  return new Date(future.length?Math.min(...future):now+60*MINUTE);
}

function calendarCells(m,weekStart=1){
  const start=m.today,end=m.targetDay,days=end-start;
  const result=[];
  if(days<0)return {columns:7,label:'TARGET PASSED',days,cells:result};
  if(days<=90){
    const detailed=days<=42,columns=detailed?7:13;
    if(detailed){
      const weekday=new Date(start*DAY).getUTCDay();
      for(let i=0;i<(weekday-weekStart+7)%7;i++)result.push({label:'',blank:true});
    }
    for(let n=0;n<=days;n++)result.push({label:String(days-n),today:n===0,target:n===days});
    return {columns,label:detailed?'BOUNDARY DATES':'COMPACT DAYS',days,cells:result};
  }
  if(days<=365){
    for(let n=0;n<=days;n+=7)result.push({label:String(Math.ceil((days-n)/7)),today:n===0,target:n+7>days});
    return {columns:8,label:'WEEK GROUPS',days,cells:result};
  }
  const begin=civilParts(start*DAY),finish=civilParts(end*DAY);
  const months=(finish.year-begin.year)*12+finish.month-begin.month;
  const group=months>48?12*Math.ceil(months/(12*48)):1;
  for(let n=0;n<=months;n+=group){
    const p=civilParts(civilMs(begin.year,begin.month+n,1));
    result.push({label:group===1?pad(p.month):String(p.year),today:n===0,target:n+group>months});
  }
  return {columns:8,label:group===1?'MONTH GROUPS':'YEAR GROUPS',days,cells:result};
}
module.exports={validateEvent,normalize,formatDuration,visualDuration,journeyAt,urgency,upcoming,compare,refreshDate,
  calendarCells,categories,validId,clamp};
