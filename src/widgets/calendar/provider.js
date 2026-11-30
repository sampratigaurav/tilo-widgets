const { monthGrid, day, overlaps } = require('./engine');

function normalizeEvents(raw,lo,hi,o) {
  const byKey=new Map();
  let rejected=0;
  for(const entry of raw){
    try {
      const start=Number(entry.startDate),end=Number(entry.endDate);
      if(!entry.startDate || !entry.endDate || !Number.isFinite(start)||!Number.isFinite(end)||end<start){rejected++;continue;}
      if(!overlaps({start,end},lo,hi))continue;
      const allDay=entry.isAllDay===true;
      if(allDay&&!o.includeAllDay)continue;
      const calendar=entry.calendar;
      const sourceId=typeof calendar?.identifier==='string'?calendar.identifier:'';
      if(o.selectionMode==='selected'&&!o.selectedCalendarIds.includes(sourceId))continue;
      const id=typeof entry.identifier==='string'?entry.identifier:'';
      const key=JSON.stringify([sourceId,id||['anonymous',byKey.size],start,end]);
      if(byKey.has(key))continue;
      // Identity keys contain no titles in the normalized result.
      const title=o.eventDetails==='full' ? String(entry.title || 'Untitled event').slice(0,180) : o.eventDetails==='hidden'?'••••':'Busy';
      let color=null;
      if(o.eventColorMode==='native'){
        const value=calendar?.color?.hex;
        if(typeof value==='string'&&/^#?[0-9a-f]{6}$/i.test(value))color='#'+value.replace(/^#/,'');
      }
      byKey.set(key,{key:String(byKey.size),start,end,allDay,free:String(entry.availability).toLowerCase()==='free',title,color});
    }catch{rejected++;}
  }
  return {events:[...byKey.values()].sort((a,b)=>a.start-b.start||a.end-b.end),rejected};
}
function queryRange(now,c,o) {
  const p=c.parts(now),today=c.civil(p),month=monthGrid(today,o.weekStart);
  const offset=(new Date(today).getUTCDay()+(o.weekStart==='monday'?6:0))%7;
  const week=today-offset*day;
  const upcoming=c.instant(c.stamp(now)+o.upcomingHorizonDays*day);
  if(['next','horizon','load-mini','agenda','timeline','planner'].includes(o.layout)){
    const next=['next','horizon','planner'].includes(o.layout);
    return {lo:c.instant(today),hi:next?Math.max(c.instant(today+day),upcoming):c.instant(today+day)};
  }
  if(['week-mini','weekline','rhythm'].includes(o.layout))return {lo:c.instant(week),hi:c.instant(week+7*day)};
  const displaysWeek=o.layout==='observatory';
  const displaysUpcoming=['command','observatory'].includes(o.layout);
  const visible=month.cells.map(cell=>cell.date);
  const adjacent=o.showAdjacentMonthDates;
  const start=adjacent?visible[0]:month.start;
  const end=adjacent?visible.at(-1)+day:month.end;
  return {lo:c.instant(displaysWeek?Math.min(start,week):start),
    hi:Math.max(c.instant(displaysWeek?Math.max(week+7*day,end):end),displaysUpcoming?upcoming:0)};
}
async function fetchCalendar(now,c,o,io,spec){
  if(spec.access==='none'||o.eventDetails==='date-only'||o.selectionMode==='none')return {status:'disabled',events:[]};
  if(o.selectionMode==='selected'&&!o.selectedCalendarIds.length)return {status:'no-selection',events:[]};
  try{
    const list=await io.calendars();
    if(!Array.isArray(list))return {status:'unavailable',events:[]};
    const chosen=o.selectionMode==='all'?list:list.filter(item=>o.selectedCalendarIds.includes(item.identifier));
    if(!chosen.length)return {status:o.selectionMode==='selected'?'no-selection':'no-calendars',events:[]};
    const {lo,hi}=queryRange(now,c,o);
    if(hi<=lo)return {status:'unavailable',events:[]};
    const raw=await io.between(new Date(lo),new Date(hi),chosen);
    if(!Array.isArray(raw))return {status:'unavailable',events:[]};
    const result=normalizeEvents(raw,lo,hi,o);
    if(result.rejected&&!result.events.length)return {status:'unavailable',events:[]};
    return {status:'available',...result};
  }catch(error){
    const message=typeof error?.message==='string'?error.message:String(error);
    const status=/authoriz|permission|access.*denied|not permitted/i.test(message)?'permission':'unavailable';
    return {status,events:[]};
  }
}
module.exports={ normalizeEvents,queryRange,fetchCalendar };
