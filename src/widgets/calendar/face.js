const { renderFace } = require('../../rendering/overrides');
const { drawing } = require('../../rendering/drawing');
const { calendar } = require('../../core/year-calendar');

const { resolveGlyphs } = require('../../typography/glyphs');
const { original: originalTokens,metricNames } = require('./config');
const { occupied,overlaps,placeTracks,duration,day,minute,clamp } = require('./engine');
const { icons } = require('./icons');

const todayColor='#74FF98', eventColor='#C7B5FF', upcomingColor='#FFB45E', conflict='#FF7373';
const levels=['#1B1B1B','#414141','#777777','#B5B5B5','#FFFFFF'];
const unavailable={permission:'CALENDAR PERMISSION REQUIRED',unavailable:'CALENDAR DATA UNAVAILABLE',
  'no-selection':'NO CALENDARS SELECTED','no-calendars':'NO CALENDARS AVAILABLE',disabled:'CALENDAR ACCESS OFF'};
const placeholder='—';
const dash=['000','000','000','111','000','000','000'];

function render(o,m,width,height,density=2){
  return renderFace('calendar', o, m, width, height, density,
    () => renderDefault(o, m, width, height, density));
}

function renderDefault(o,m,width,height,density=2){
  const original = o.theme?.tokens ?? originalTokens;
  const glyphs = resolveGlyphs(o);
  const [W,H]=o.referenceSize;
  const warning=(m.spec.access==='required' || (m.spec.access==='optional' && o.selectionMode!=='none') || o.layout==='command')&&!m.data
    ? unavailable[m.source.status] : m.source.rejected?'PARTIAL CALENDAR DATA':'';
  const status=[warning,m.c.fallback?'DEVICE TIMEZONE':'',m.source.demo?'DEMO':''].filter(Boolean).join(' / ');
  const d=drawing(o,width,status?height*(H-12)/H:height,density);
  const { led,rectangle,rule,physicalPixel }=d;
  const head=o.showHeader&&!o.pureDisplay,foot=o.showFooter&&!o.pureDisplay;
  const c=m.c;
  const date=m.date;
  const upper=(s)=>String(s).toLocaleUpperCase(c.locale);
  const civil=(v,pattern)=>c.civilLabel(v,pattern);
  const month=(v=m.today,long=true)=>upper(civil(v,{month:long?'long':'short'}));
  const weekDay=(v=m.today,long=true)=>upper(civil(v,{weekday:long?'long':'short'}));
  const shortDate=v=>civil(v,{day:'numeric',month:'short'});
  const pct=value=>value==null?placeholder:(value*100).toFixed(1)+'%';
  const value=n=>n??placeholder;
  const time=ms=>c.time(ms);
  const number=(n,len=2)=>o.showLeadingZeros?String(n).padStart(len,'0'):String(n);
  const text=(s,x,y,w,size=9,align='left',color=original.secondary,font)=>d.label(String(s??''),x,y,w,size,align,color,font);
  const light=(s,x,y,w,size=12,align='left',color=o.color)=>text(s,x,y,w,size,align,color);
  const title=(s,x,y,w,size=13,align='left',color=original.white)=>{
    const cap=Math.max(2,Math.floor(w/(size*0.57)));
    const chars=Array.from(String(s??''));
    const str=chars.length>cap?chars.slice(0,cap-1).join('')+'…':chars.join('');
    text(str,x,y,w,size,align,color,'system');
  };
  const pulse=(x,y,w,h,active,color=o.color,glow=0.3)=>led(x,y,w,h,active,
    Math.min(w,h)*o.roundness,color,o.glow*glow);
  const outline=(x,y,w,h,color,edge=physicalPixel,r=2)=> {
    rectangle(x,y,w,h,color,1,r);
    if(w>edge*2&&h>edge*2)rectangle(x+edge,y+edge,w-edge*2,h-edge*2,original.background,1,Math.max(0,r-edge));
  };
  function digits(str,x,y,w,h,max){
    const normalized=String(str).replace(/[^0-9-]/g,'')||'--';
    const maps=Array.from(normalized,ch=>glyphs[ch]||dash);
    const units=maps.map(rows=>(rows[0].length-1)*1.24+1);
    const total=units.reduce((a,b)=>a+b,0)+(maps.length-1)*1.48;
    const dot=Math.min(max,w/total,h/8.44);
    let left=x+(w-total*dot)/2;
    const top=y+(h-8.44*dot)/2;
    maps.forEach((rows,i)=>{
      rows.forEach((row,r)=>Array.from(row).forEach((cell,k)=>pulse(left+k*dot*1.24,top+r*dot*1.24,dot,dot,Number(cell),o.color,1)));
      left+=(units[i]+1.48)*dot;
    });
  }
  function markIcon(name,x,y,span,color){
    const s=span/10.92;
    icons[name].forEach((row,r)=>Array.from(row).forEach((cell,k)=>{
      if(cell==='1')pulse(x+k*1.24*s,y+r*1.24*s,s,s,1,color,0.85);
    }));
  }
  const todayTag=m.cal.isoYear!==date.year?' / '+m.cal.isoYear:'';
  const weekLabel=o.weekStart==='monday'?'ISO WEEK / '+m.cal.isoWeek+todayTag:'WEEK / SUN START';
  const weekRange=()=>{
    const start=m.week[0].date,end=m.week[6].date;
    return month(start,false)===month(end,false)?
      civil(start,{day:'numeric'})+'–'+civil(end,{day:'numeric'})+' '+month(end,false):
      shortDate(start)+'–'+shortDate(end);
  };
  const year=o.showYear?' / '+date.year:'';
  const densityLevel=(entry)=>{
    if(!entry||entry.count==null)return 0;
    if(o.densityMode==='binary')return entry.count?4:0;
    if(o.densityMode==='event-count')return [1,2,4,6].filter(cut=>entry.count>=cut).length;
    if(o.densityMode==='occupied-duration')return Math.min(4,Math.ceil(4*entry.occupied/Math.max(1,(entry.hi-entry.lo)/minute)));
    return 0;
  };

  function monthGrid(x,y,w,h,variant){
    const numeric=variant!=='mosaic';
    const large=variant==='tiles';
    const dx=w/7;
    const dy=(h-15)/m.grid.rows;
    if(!o.pureDisplay){
      const first=m.grid.start-((new Date(m.grid.start).getUTCDay()+(o.weekStart==='monday'?6:0))%7)*day;
      for(let i=0;i<7;i++)text(civil(first+i*day,{weekday:'narrow'}),x+i*dx,y,dx,large?9:8,'center');
    }
    for(const cell of m.grid.cells) {
      if(!cell.inside&&!o.showAdjacentMonthDates)continue;
      const today=cell.date===m.today&&o.highlightToday;
      const future=cell.date>m.today;
      const px=x+cell.column*dx,py=y+15+cell.row*dy;
      const bx=px+dx*(large?0.07:0.09),by=py+1,bw=dx*(large?0.86:0.82),bh=dy-2.3;
      const info=cell.inside?m.monthly[cell.day-1]:null;
      const dots=o.showEventIndicators&&m.data&&(info?.count>0||(!cell.inside&&m.events.some(e=>
        overlaps(e,c.instant(cell.date),c.instant(cell.date+day)))));
      const level=densityLevel(info);
      const weekend=[0,6].includes(new Date(cell.date).getUTCDay());
      if(today){
        rectangle(bx,by,bw,bh,todayColor,1,Math.min(4,bh*0.14));
      }else if(numeric){
        if(large||level)rectangle(bx,by,bw,bh,level&&!future?levels[level]:'#101010',1,3);
      }else if(!cell.inside||future){
        if(o.showInactivePixels)pulse(bx,by,bw,bh,0);
      }else if(o.densityMode==='progress'){
        pulse(bx,by,bw,bh,1);
      }else if(level){
        pulse(bx,by,bw,bh,1,levels[level]);
      }else if(o.showInactivePixels)pulse(bx,by,bw,bh,0);
      if(numeric){
        const label=civil(cell.date,{day:'numeric'});
        text(label,px,py+Math.max(0,(dy-(large?18:12))/2)-1,dx,large?15:10,'center',
          today||level>=3&&!future?original.background:!cell.inside||weekend&&o.weekendStyle==='dim'?original.secondary:o.color);
      }
      if(dots){
        const dw=large?8:4;
        rectangle(px+(dx-dw)/2,py+dy-4,dw,2,today?'#101010':eventColor,1,1);
      }
      if(o.showWeekNumbers&&o.weekStart==='monday'&&cell.column===0&&!o.pureDisplay){
        const a=new Date(cell.date);
        const k=calendar(a.getUTCFullYear(),a.getUTCMonth()+1,a.getUTCDate());
        text(k.isoWeek,x-10,py+dy*0.25,9,5.4,'right');
      }
    }
  }
  function weekStrip(x,y,w,tileHeight,segments){
    const step=w/7;
    m.week.forEach((entry,i)=>{
      const xx=x+i*step;
      const today=entry.date===m.today&&o.highlightToday;
      text(civil(entry.date,{weekday:'narrow'}),xx,y,step,8,'center');
      rectangle(xx+2,y+16,step-4,tileHeight,today?todayColor:'#101010',1,4);
      light(civil(entry.date,{day:'numeric'}),xx,y+19,step,segments?20:11,'center',today?original.background:o.color);
      if(!o.showEventIndicators||!m.data)return;
      if(segments){
        const sx=(step-5)/5;
        for(let j=0;j<5;j++)pulse(xx+2+j*sx,y+tileHeight+24,sx-1.2,10,j<entry.count?1:0,eventColor);
        if(entry.count>5&&o.showOverflowIndicator)text('+'+(entry.count-5),xx,y+tileHeight+36,step,7,'center');
      }else if(entry.count>0)rectangle(xx+step/2-1.7,y+tileHeight+11,3.4,2,today?'#101010':eventColor,1,1);
    });
  }
  const eventInk=(event)=>event.end<=m.now ? original.dim :
    event.start<=m.now ? todayColor : (o.eventColorMode==='native'&&event.color?event.color:upcomingColor);
  const eventRange=event=>event.allDay?'ALL DAY':time(event.start)+' – '+time(event.end);
  function row(event,x,y,w,showEnd=true){
    const faded=event.end<=m.now&&o.completedEvents==='dim';
    const color=eventInk(event);
    rectangle(x,y+1,4,18,color,1,1);
    text(event.allDay?'ALL DAY':time(event.start),x+10,y+3,61,10,'left',color);
    title(event.title,x+72,y+1,w-72-(showEnd?63:0),13,'left',faded?original.secondary:original.white);
    if(showEnd&&!event.allDay)text(time(event.end),x+w-61,y+4,61,9,'right');
  }
  const ongoing=m.upcoming.state==='ongoing';
  const next=m.upcoming.event;
  const remaining=Math.ceil(m.period||0);
  const countdown=m.period==null?{number:'--',unit:'MINUTES',line:placeholder}:(()=>{
    const base=m.period;
    const n=o.adaptiveUnits&&base>=1440?Math.ceil(base/1440):o.adaptiveUnits&&base>=60?Math.ceil(base/60):remaining;
    const unit=o.adaptiveUnits&&base>=1440?'DAYS':o.adaptiveUnits&&base>=60?'HOURS':'MINUTES';
    const seconds=Math.ceil(base*60);
    return {number:number(n),unit,line:o.countdownPrecision==='seconds'&&base<60?
      Math.floor(seconds/60)+'M '+String(seconds%60).padStart(2,'0')+'S':n+' '+(n===1?unit.slice(0,-1):unit)};
  })();
  const countColor=ongoing?todayColor:upcomingColor;
  function timeline(vertical){
    const {lo,hi}=m.work;
    const visible=m.current.events.filter(e=>o.completedEvents!=='hide'||e.end>m.now);
    const track=placeTracks(visible,lo,hi,vertical?12:2);
    const fraction=value=>clamp((value-lo)/(Math.max(1,hi-lo)));
    const allDay=visible.filter(e=>e.allDay);
    const before=vertical?103:43;
    const axis=vertical?198:294;
    const pos=t=>before+axis*fraction(t);
    if(vertical){
      if(head)text('DAILY PLANNER',20,14,298);
      light(weekDay()+' · '+shortDate(m.today),20,32,298,26);
      text(m.data?m.current.count+' EVENTS / '+duration(m.current.occupied)+' OCCUPIED':placeholder,20,73,298,8);
      if(allDay.length)title('ALL DAY · '+allDay.map(e=>e.title).join(' / '),20,87,298,9);
    }else{
      if(head){text('TIMELINE / TODAY',20,15,164);light(m.data?m.current.count+' EVENTS':placeholder,218,15,100,9,'right');}
      if(allDay.length)title('ALL DAY · '+allDay.map(e=>e.title).join(' / '),20,28,297,8);
    }
    for(let instant=lo;instant<=hi;instant+=(vertical?60:120)*minute){
      const mark=pos(instant);
      const short=o.timeFormat==='24h'?String(c.parts(instant).hour):time(instant);
      if(vertical){text(time(instant),20,mark-5,43,7.5);rule(66,mark,251);}
      else{const x=20+mark-before;text(short,x-9,115,23,8,'center');rule(x,112,physicalPixel,3);}
    }
    if(!vertical)rule(20,109,294);
    for(const e of track.blocks){
      const t=pos(e.from),end=pos(e.to),dim=e.end<=m.now&&o.completedEvents==='dim';
      const ink=e.overlap?conflict:eventInk(e);
      const flags=o.showContinuationIndicators?(e.start<lo?'‹ ':'')+(e.end>hi?' ›':''):'';
      if(vertical){
        const column=250/Math.max(1,Math.min(12,e.columns));
        const x=66+e.track*column;
        const h=Math.max(physicalPixel,end-t);
        rectangle(x,t,column-3,h,ink,dim?0.1:0.2,3);
        rectangle(x,t,Math.min(3,column-3),h,ink,dim?0.35:1,1);
        if(h>=11&&column>=25)title(flags+e.title,x+6,t+0.5,column-9,10,'left',dim?original.dim:original.white);
        if(e.overlap&&h>=11&&column>80)text('OVERLAP',x+column-40,t+1,36,6,'right',conflict);
      }else{
        const x=20+t-before;
        const w=Math.max(physicalPixel,end-t);
        const y=53+e.track*28;
        rectangle(x,y,w,20,ink,dim?0.22:0.58,3);
        if(w>=18)title(flags+e.title,x+1.5,y+3.1,w-3,8,'left',original.white);
      }
    }
    if(o.showCurrentTimeMarker&&m.now>=lo&&m.now<hi){
      const mark=pos(m.now);
      if(vertical){rectangle(63,mark,255,1.15,todayColor);rectangle(62,mark-1,4,4,todayColor,1,2);}
      else{rectangle(20+mark-before,45,1.4,64,todayColor);rectangle(17.8+mark-before,43,5,5,todayColor,1,2);}
    }
    if(foot){
      if(vertical){
        text(track.overflow&&o.showOverflowIndicator?'+'+track.overflow+' MORE':
          next?'NEXT / '+(ongoing?'ONGOING':countdown.line):m.data?'NO UPCOMING EVENT':placeholder,20,327,137,8);
        if(next)title(next.title,157,325,161,11,'right');
      }else{
        text(time(lo)+' – '+time(hi),20,137,130,8);
        text(track.overflow&&o.showOverflowIndicator?'+'+track.overflow+' MORE':
          track.blocks.some(e=>e.overlap)?'OVERLAP / NOW '+time(m.now):'NOW / '+time(m.now),156,137,162,8,'right');
      }
    }
  }
  function dayHero(x,y,w,h,max){
    digits(number(date.day),x,y,w,h,max);
  }
  function eventCard(small){
    const x=small?14:177,w=small?130:141;
    if(head)text(small?'UP NEXT': 'NEXT EVENT / '+upper(shortDate(m.today)),small?14:20,13,small?131:220,9);
    if(!next){
      if(!small)markIcon('next',42,54,43,m.data?o.color:original.secondary);
      light(m.data?'NO UPCOMING EVENT':placeholder,x,52,w,small?15:18);
      return;
    }
    if(small){
      light(time(next.start),14,33,130,30);
      text(ongoing?'ENDS IN '+countdown.line:'IN '+countdown.line,14,74,130,8,'left',countColor);
      rule(14,91,130);
      title(next.title,14,98,130,15);
      text(eventRange(next),14,120,130,8);
      if(foot)text(c.civil(c.parts(next.start))===m.today?'TODAY':upper(shortDate(c.civil(c.parts(next.start)))),14,138,130,8);
    }else{
      digits(countdown.number,19,38,124,80,8.47);
      rule(158,32,physicalPixel,109);
      title(next.title,x,42,w,22);
      text(eventRange(next),x,75,w,10);
      text(ongoing?'ONGOING'+(m.upcoming.additional?' / +'+m.upcoming.additional:''):
        c.civil(c.parts(next.start))===m.today?'UPCOMING':upper(shortDate(c.civil(c.parts(next.start)))),x,98,w,8,'left',countColor);
      const active=ongoing?clamp((m.now-next.start)/(next.end-next.start)):
        clamp(1-m.period/o.progressWindowMinutes);
      for(let i=0;i<18;i++)pulse(x+i*7.8,121,6,10,i<Math.round(active*18)?1:0,countColor);
      if(foot)text(countdown.unit+(ongoing?' TO END':' REMAINING'),20,138,133,8);
    }
  }

  const layouts={
    date(){
      if(head)text(month()+ (o.showYear?' '+date.year:''),14,17,130,10,'center');
      dayHero(17,37,124,83,8.87);
      if(foot&&o.showWeekday)light(weekDay(),14,131,130,12,'center');
    },
    pocket(){
      if(head)light(month(m.today,false)+year,12,12,134,12);
      monthGrid(9,32,140,103,'compact');
      if(foot)text('MONTH / '+String(date.month).padStart(2,'0'),14,140,130,8);
    },
    'mosaic-mini'(){
      if(head)light(month(m.today,false)+year,13,12,132,12);
      monthGrid(12,o.pureDisplay?16:31,134,o.pureDisplay?126:102,'mosaic');
      if(foot)light(o.densityMode==='progress'?'PROGRESS / '+pct(m.progress):
        m.data?'EVENT DAYS / '+m.monthDays:'EVENT DATA OFF',14,139,130,8);
    },
    next(){eventCard(true);},
    'week-mini'(){
      if(head)text(weekLabel,14,13,130,9);
      light(weekRange(),14,34,130,22);
      weekStrip(12,77,134,26,false);
      if(foot&&o.showWeekday)text(weekDay()+' / TODAY',14,137,130,8);
    },
    'load-mini'(){
      if(head)text('TODAY / SCHEDULE',14,13,130);
      digits(m.data?number(m.current.count):'--',14,31,68,72,8.06);
      text('EVENTS',20,107,61,8);
      light(duration(m.current.occupied),84,53,60,15);
      text('OCCUPIED',84,78,60,7);
      m.slotData(m.today,0,24,60).forEach((slot,i)=>{
        const x=13+(i%12)*11,y=120+Math.floor(i/12)*11;
        if(slot.fraction==null)outline(x,y,8.5,8,'#555555');
        else {
          if(o.showInactivePixels)pulse(x,y,8.5,8,0);
          if(slot.fraction>0)rectangle(x,y,8.5*slot.fraction,8,o.color,o.brightness,1);
        }
      });
      if(foot)text('24-HOUR LOAD',14,144,130,7);
    },
    signature(){
      if(head)text(month()+year,18,14,135,10);
      dayHero(18,33,132,89,9);
      if(foot&&o.showWeekday)light(weekDay(),18,132,135,11);
      rule(162,19,physicalPixel,119);
      if(head)light(month(m.today,false)+year,179,14,142,10);
      monthGrid(175,34,145,113,'compact');
    },
    agenda(){
      if(head){text('TODAY / AGENDA',20,14,174);text(upper(shortDate(m.today))+' / '+weekDay(m.today,false),208,14,110,9,'right');}
      let entries=m.current.events.filter(e=>e.allDay||o.completedEvents!=='hide'||e.end>m.now);
      if(o.preferOngoingEvent)entries=[...entries].sort((a,b)=>Number(b.start<=m.now&&b.end>m.now&&!b.allDay)-Number(a.start<=m.now&&a.end>m.now&&!a.allDay)||a.start-b.start);
      if(!entries.length)light(m.data?'NO EVENTS':placeholder,20,67,298,17);
      const rows=o.maximumAgendaRows;
      if(o.separateAllDayEvents&&entries.some(e=>e.allDay)){
        const all=entries.filter(e=>e.allDay);
        entries=[{...all[0],title:all.map(e=>e.title).join(' / ')},...entries.filter(e=>!e.allDay)];
      }
      entries.slice(0,rows).forEach((entry,i)=>row(entry,20,32+i*27,298));
      if(foot&&entries.length>rows&&o.showOverflowIndicator)text('+'+(entries.length-rows)+' MORE',180,143,138,8,'right');
    },
    timeline(){timeline(false);},
    mosaic(){
      if(head)text('MONTH / '+month(),20,14,298,9);
      monthGrid(19,o.pureDisplay?12:30,o.pureDisplay?300:146,o.pureDisplay?133:112,'mosaic');
      if(!o.pureDisplay){
        rule(178,32,physicalPixel,104);
        text(o.densityMode==='progress'?'MONTH PROGRESS':'MONTH EVENT DAYS',194,42,124,8);
        light(o.densityMode==='progress'?pct(m.progress):value(m.monthDays),194,58,124,27);
        text('DAY '+date.day+' OF '+m.grid.length,194,96,124,8);
        if(foot){text(number(m.grid.length-date.day)+' DAYS LEFT',194,114,124,10);text('NEXT / '+month(m.grid.end),194,136,124,8);}
      }
    },
    weekline(){
      if(head){text(weekLabel,20,15,126);light(weekRange(),153,14,164,14,'right');}
      weekStrip(19,42,301,38,true);
      if(foot)text('WEEKLY EVENTS / '+(m.data?m.weekCount+' TOTAL':placeholder),20,137,298,10);
    },
    horizon(){eventCard(false);},
    command(){
      if(head)text('CALENDAR / COMMAND CENTER',20,14,298,10);
      dayHero(21,35,107,64,7.66);
      text(month()+year,148,38,170,10);
      if(o.showWeekday)light(weekDay(),148,52,170,23);
      text((o.weekStart==='monday'?weekLabel:'ISO WEEK / '+m.cal.isoWeek+todayTag),148,85,170,8);
      rule(20,107,298);
      monthGrid(20,116,298,139,'compact');
      if(foot&&o.showNextEvent){
        rule(20,263,298);
        text('UPCOMING EVENTS',20,271,298,9);
        if(!m.upcomingList.length)light(m.data?'NO UPCOMING EVENTS':placeholder,20,294,298,13);
        m.upcomingList.slice(0,2).forEach((entry,i)=>row(entry,20,286+i*26,298));
      }
    },
    planner(){timeline(true);},
    chronicle(){
      if(head){text('MONTHLY CHRONICLE',20,16,298,9);light(month()+year,20,41,298,29);}
      monthGrid(20,91,298,220,'tiles');
      if(foot){text(m.data?m.monthDays+' EVENT DAYS':'MONTH OVERVIEW',20,327,149);text(month(m.today,false)+' / '+m.grid.length+' DAYS',174,327,144,9,'right');}
    },
    rhythm(){
      if(head){text('WEEKLY RHYTHM',20,15,298);light(weekRange(),20,31,298,24);}
      const slots=m.week.map(entry=>m.slotData(entry.date,o.startHour,o.endHour,o.intervalMinutes));
      const rows=slots[0].length;
      const dy=184/Math.max(1,rows);
      m.week.forEach((entry,i)=>{
        const x=66+i*36;
        const today=entry.date===m.today&&o.highlightToday;
        text(civil(entry.date,{weekday:'narrow'}),x,71,30,9,'center',today?todayColor:original.secondary);
        light(civil(entry.date,{day:'numeric'}),x,87,30,13,'center',today?todayColor:o.color);
        if(today)outline(x-2,111,34,188,todayColor,0.8,3);
        slots[i].forEach((slot,row)=>{
          const y=114+row*dy;
          if(slot.fraction==null)outline(x,y,30,dy*0.75,'#555555',physicalPixel,1);
          else {
            if(o.showInactivePixels)pulse(x,y,30,dy*0.75,0);
            if(slot.fraction>0)rectangle(x,y,Math.max(physicalPixel,30*slot.fraction),dy*0.75,o.color,o.brightness,1);
          }
          if(i===0&&row%(o.intervalMinutes===30?2:1)===0)text(slot.label,20,y,43,7);
        });
      });
      if(foot)text('WEEKLY LOAD / OCCUPIED vs FREE',20,325,298,8);
    },
    orbit(){
      if(head)text('CALENDAR / MONTHLY ORBIT',20,14,298);
      const cx=169,cy=177,r=o.pureDisplay?129:123;
      // Stabilize trigonometric coordinates before snapping LED edges or positioning labels.
      const stable = value => Number(value.toFixed(12));
      m.monthly.forEach((entry,i)=>{
        const a=2*Math.PI*i/m.grid.length-Math.PI/2;
        const rx=stable(Math.cos(a)),ry=stable(Math.sin(a));
        const x=cx+r*rx,y=cy+r*ry,current=entry.date===m.today&&o.highlightToday;
        if(current)rectangle(x-7.5,y-7.5,15,15,todayColor,1,2.2);
        else pulse(x-7.5,y-7.5,15,15,entry.date<m.today?1:0,o.color,0.35);
        if(!o.pureDisplay&&o.showDateLabels)text(i+1,cx+144*rx-11,cy+144*ry-5,22,8,'center',current?todayColor:original.secondary);
        if(o.showEventRing&&o.showEventIndicators&&m.data&&entry.count>0)rectangle(cx+102*rx-2,cy+102*ry-2,4,4,eventColor,1,1);
      });
      if(!o.pureDisplay){
        text(month(),76,108,186,10,'center');
        dayHero(107,132,124,86,8.87);
        text((o.showWeekday?weekDay():'')+year,76,232,186,9,'center');
      }
      if(foot){text('DAY '+date.day+' / '+m.grid.length,20,333,133,9);light(pct(m.progress),186,332,132,11,'right');}
    },
    observatory(){
      if(head)text('SCHEDULE / OBSERVATORY',20,15,298);
      const vals={
        'today-event-count':m.data?number(m.current.count):placeholder,'today-occupied-duration':duration(m.current.occupied),
        'weekly-event-count':value(m.weekCount),'working-window-occupancy':pct(m.workingOccupied==null?null:m.workingOccupied/Math.max(1,m.workingMinutes)),
        'working-window-free':duration(m.workingOccupied==null?null:m.workingMinutes-m.workingOccupied),
        'weekly-occupied-duration':duration(m.data?m.week.reduce((a,b)=>a+b.occupied,0):null),
        'month-event-days':value(m.monthDays),'next-countdown':next?countdown.line:placeholder,
      };
      o.modules.forEach((metric,i)=>{
        const x=20+(i%2)*153,y=39+Math.floor(i/2)*66;
        outline(x,y,145,57,original.divider,0.65,6);
        rectangle(x+1,y+1,143,55,'#101010',1,5);
        text(metricNames[metric],x+9,y+8,127,8);
        light(vals[metric],x+9,y+24,127,21);
      });
      text('WEEKLY OCCUPIED TIME',20,177,298,9);
      const scale=Math.max(1,...m.week.map(entry=>entry.occupied||0));
      m.week.forEach((entry,i)=>{
        const x=21+i*43;
        for(let j=0;j<8;j++) {
          if(entry.occupied==null) { if(j===0)outline(x,265,32,6,'#555555'); }
          else pulse(x,265-j*9,32,6.5,j<(entry.occupied*8/scale)?1:0,entry.date===m.today?todayColor:o.color,0.15);
        }
        text(civil(entry.date,{weekday:'narrow'}),x,280,32,8,'center');
      });
      if(foot&&o.showNextEvent){rule(20,298,298);text('NEXT EVENT',20,308,103,8);
        if(next){title(next.title,20,321,209,13);light(time(next.start),226,320,92,12,'right');}
        else light(m.data?'NO UPCOMING EVENT':placeholder,20,322,298,12);
      }
    },
  };
  layouts[o.layout]();
  if(status){
    const bottom=drawing(o,width,height,density);
    bottom.label(status,14,H-12,W-28,7,'center',warning?upcomingColor:original.secondary);
    return [...d.commands(),...bottom.commands()];
  }
  return d.commands();
}
module.exports={render};
