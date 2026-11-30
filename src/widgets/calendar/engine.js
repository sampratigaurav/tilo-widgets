const { calendar,monthLengths } = require('../../core/year-calendar');
const { minute, day, clamp } = require('../../core/units');
const { clock, dateCode } = require('../../core/calendar-clock');
const key=value=>new Date(value).toISOString().slice(0,10);

function monthGrid(civil,weekStart) {
  const date=new Date(civil);
  const year=date.getUTCFullYear(),month=date.getUTCMonth()+1;
  const start=dateCode(year,month,1);
  const length=monthLengths(year)[month-1];
  const offset=(new Date(start).getUTCDay()+(weekStart==='monday'?6:0))%7;
  const rows=Math.ceil((offset+length)/7);
  return {start,end:start+length*day,length,rows,cells:Array.from({length:rows*7},(_,i)=>({
    date:start+(i-offset)*day,day:i-offset+1,inside:i>=offset&&i<offset+length,row:Math.floor(i/7),column:i%7,
  }))};
}

function occupied(events,start,end,options) {
  const rows=events.filter(e=>(!options.excludeAllDayFromOccupancy||!e.allDay)&&(!options.excludeFreeEventsFromOccupancy||!e.free))
    .map(e=>({start:Math.max(start,e.start),end:Math.min(end,e.end)})).filter(e=>e.end>e.start).sort((a,b)=>a.start-b.start);
  let total=0;
  let last=null;
  for(const event of rows){
    if(!last||event.start>last.end){
      if(last)total+=last.end-last.start;
      last=event;
    }else last.end=Math.max(last.end,event.end);
  }
  return (total+(last?last.end-last.start:0))/minute;
}
function overlaps(e,start,end){return e.start<end&&(e.end>start||e.start===e.end&&e.start>=start);}
function chooseEvent(events,now,horizon,preferOngoing){
  const timed=events.filter(e=>!e.allDay&&e.start<horizon).sort((a,b)=>a.start-b.start||a.end-b.end);
  const doing=timed.filter(e=>e.start<=now&&e.end>now);
  if(preferOngoing&&doing.length)return {state:'ongoing',event:doing[0],additional:doing.length-1};
  const event=timed.find(e=>e.start>now);
  return event?{state:'upcoming',event,additional:0}:{state:'clear',event:null,additional:0};
}
function placeTracks(events,lo,hi,limit=Infinity){
  const trackEnds=[];
  const all=[];
  const sorted=events.filter(e=>!e.allDay&&overlaps(e,lo,hi)).map(e=>({...e,from:Math.max(lo,e.start),to:Math.min(hi,e.end)}))
    .sort((a,b)=>a.from-b.from||b.to-a.to);
  let group=[];
  let groupEnd=-Infinity;
  const finish=()=>{for(const e of group)e.columns=trackEnds.length;};
  for(const event of sorted){
    if(event.from>=groupEnd){finish();group=[];trackEnds.length=0;groupEnd=-Infinity;}
    let track=trackEnds.findIndex(end=>end<=event.from);
    if(track<0)track=trackEnds.length;
    trackEnds[track]=Math.max(event.from+1,event.to);
    groupEnd=Math.max(groupEnd,trackEnds[track]);
    const entry={...event,track,overlap:false};
    for(const prior of group)if(prior.to>event.from&&event.to>prior.from){prior.overlap=true;entry.overlap=true;}
    group.push(entry);
    all.push(entry);
  }
  finish();
  return {blocks:all.filter(e=>e.track<limit),overflow:all.filter(e=>e.track>=limit).length};
}

function refreshDate(now,c,model,enabled){
  const layout=model.spec;
  const cap=c.instant(model.today+day);
  const interval=(enabled||layout.access==='required'||model.continuous)?now+layout.minutes*minute:Infinity;
  const boundaries=enabled?model.events.flatMap(event=>[event.start,event.end]).filter(v=>v>now):[];
  return new Date(Math.min(cap,interval,...boundaries));
}
function duration(amount){
  if(amount==null)return '—';
  const n=Math.max(0,Math.round(amount));
  return n>=60?(Math.floor(n/60)+'H '+String(n%60).padStart(2,'0')+'M'):n+'M';
}
function modelFor(now,c,o,source,spec) {
  const date=c.parts(now),today=c.civil(date),grid=monthGrid(today,o.weekStart);
  const cal=calendar(date.year,date.month,date.day,o.weekStart);
  const startWeek=today-cal.weekday*day;
  const events=source.events || [];
  const data=source.status==='available';
  const bounds=t=>[c.instant(t),c.instant(t+day)];
  function summary(t){
    const [lo,hi]=bounds(t);
    const list=events.filter(e=>overlaps(e,lo,hi));
    return {date:t,lo,hi,events:list,count:data?list.length:null,occupied:data?occupied(list,lo,hi,o):null};
  }
  const current=summary(today);
  const week=Array.from({length:7},(_,i)=>summary(startWeek+i*day));
  const monthly=Array.from({length:grid.length},(_,i)=>summary(grid.start+i*day));
  const window=(value,start=o.startHour,end=o.endHour)=>({lo:c.instant(value+start*60*minute),hi:c.instant(value+end*60*minute)});
  const work=window(today);
  const workingMinutes=(work.hi-work.lo)/minute;
  const workingOccupied=data?occupied(events,work.lo,work.hi,o):null;
  const horizon=c.instant(c.stamp(now)+o.upcomingHorizonDays*day);
  const upcoming=chooseEvent(events,now,horizon,o.preferOngoingEvent);
  const period=upcoming.event?Math.max(0,(upcoming.state==='ongoing'?upcoming.event.end-now:upcoming.event.start-now)/minute):null;
  const progress=o.progressMode==='continuous'?clamp((now-c.instant(grid.start))/(c.instant(grid.end)-c.instant(grid.start))):date.day/grid.length;
  const slotData=(civil,start,end,step)=>{
    const {slots}=c.gridRange(civil,start,end,step);
    return slots.map(slot=>({...slot,fraction:!data||slot.minutes===0?null:clamp(slot.spans.reduce((sum,span)=>
      sum+occupied(events,span.start,span.end,o),0)/slot.minutes)}));
  };
  return {
    now,c,date,today,grid,cal,source,data,events,current,week,monthly,work,workingMinutes,workingOccupied,upcoming,period,progress,
    weekCount:data?new Set(week.flatMap(entry=>entry.events.map(e=>e.key))).size:null,
    upcomingList:events.filter(e=>!e.allDay&&e.start>now&&e.start<horizon),
    monthDays:data?monthly.filter(entry=>entry.count>0).length:null,
    slotData,spec,continuous:o.progressMode==='continuous'&&['mosaic','mosaic-mini','orbit'].includes(o.layout),
  };
}
module.exports={ clock,monthGrid,occupied,overlaps,chooseEvent,placeTracks,refreshDate,modelFor,duration,day,minute,key,clamp };
