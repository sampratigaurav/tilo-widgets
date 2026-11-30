const { renderFace } = require('../../rendering/overrides');
const {drawing}=require('../../rendering/drawing');
const {resolveGlyphs}=require('../../typography/glyphs');
const {order}=require('../../components/matrix');
const {ringCells,ringPoint,rankFill}=require('../../components/radial');
const {civilParts,DAY}=require('../../core/civil-time');
const {horizonFor,intervalState,intervalIndex,groupMilestones,timelineRows}=require('./model');
const {calendarGeometry,useGrouped}=require('./calendar');
const {original: originalTokens,present,memory,future}=require('./config');
const icons=require('./icons');

const panel='#101010', insetFor={small:14,medium:18,large:20};
const groups=['CHILDHOOD','TEENS','TWENTIES','THIRTIES','FORTIES','FIFTIES','SIXTIES','SEVENTIES','EIGHTIES','NINETIES'];
const valueText=value=>String(value??'');
const count=value=>Number.isFinite(value)?value.toLocaleString('en-US'):'—';
const percentage=part=>(part*100).toFixed(2)+'%';

function render(o,m,width,height,density=2){
  return renderFace('life', o, m, width, height, density,
    () => renderDefault(o, m, width, height, density));
}

function renderDefault(o,m,width,height,density=2){
  const original = o.theme?.tokens ?? originalTokens;
  const glyphs = resolveGlyphs(o);
  const surface = original.surface ?? panel;
  const [W,H]=o.referenceSize, inset=insetFor[o.family], spec=o.spec;
  const d=drawing(o,width,height,density), base=drawing(o,width,height,density);
  const head=o.showHeader&&!o.pureDisplay,foot=o.showFooter&&!o.pureDisplay;
  const scale=Math.min(width/W,height/H);
  const marker=o.color.toUpperCase()===present?original.white:present;
  const title=o.layout==='decades-dashboard'?'DECADES':o.layout.replace(/-/g,' ').toUpperCase();
  const text=(v,x,y,w,font=8,align='left',color=original.secondary)=>d.label(valueText(v),x,y,w,font,align,color);
  const hero=(v,x,y,w,font=26,align='left',color=o.color)=>text(v,x,y,w,font,align,color);
  const rect=(x,y,w,h,color=panel,radius=0)=>d.rectangle(x,y,w,h,color,1,radius);
  const pixel=(x,y,w,h,intensity=1,color=o.color,glow=.35)=>d.led(x,y,w,h,intensity,o.roundness*Math.min(w,h),color,o.glow*glow);
  const frame=(x,y,w,h,c)=>{
    if(Math.min(w,h)*scale*density<3){rect(x,y,w,h,c);return;}
    const line=Math.min(1,w/3,h/3);
    rect(x,y,w,line,c);rect(x,y+h-line,w,line,c);
    rect(x,y,line,h,c);rect(x+w-line,y,line,h,c);
  };
  function header(){
    if(head)text('LIFE / '+title,inset,14,W-2*inset);
  }
  function setup(label,reason){
    header();hero(label,inset,H/2-18,W-2*inset,21,'center');
    text(reason,inset,H/2+14,W-2*inset,8,'center');
    return d.commands();
  }
  if(o.setupError)return setup('SETUP','CHECK WIDGET CONFIGURATION');
  if(m.status==='setup')return setup('SETUP','CREATE A LIFE PROFILE');
  if(m.status==='invalid')return setup('DATE','CHECK YOUR BIRTH DATE');
  let horizon=m.horizon;
  if(o.layout==='century'){
    if(!m.profile.visualization.centuryConfirmed)return setup('CHOOSE HORIZON','CONFIRM 100 YEARS IN SETUP');
    horizon=horizonFor(m,100);
  }
  if(spec.requiresHorizon&&!horizon)return setup('CHOOSE HORIZON','SET AN EXPLICIT VISUALIZATION RANGE');
  header();
  const age=m.completedAge,chapter=m.chapter;
  const progress=horizon?.progress;
  const birthday=m.birthdayToday?'TODAY':m.daysUntilNextBirthday===null?'—':m.daysUntilNextBirthday+'D';
  const shownMilestones=o.showMilestones?m.milestones:[];
  const geometry=()=>calendarGeometry(m,horizon);
  const horizonLabel=horizon?String(horizon.years)+'-YEAR HORIZON':'';
  const notes={presence:'YOU ARE HERE',perspective:'YOUR TIME SO FAR',reflection:'A MOMENT TO REFLECT'};
  const note=notes[o.philosophy];
  const horizonReadout=()=>!o.showAge?horizonLabel:age>horizon.years?age+' YEARS / '+horizonLabel:age+' / '+horizon.years+' YEARS';

  function digits(value,x,y,w,h,align='left'){
    const chars=[...String(value)], n=chars.length*6-1;
    const pitch=Math.min(w/n,h/7), size=pitch/1.24;
    const span=(n-1)*pitch+size;
    let left=x+(align==='center'?(w-span)/2:align==='right'?w-span:0);
    for(const char of chars){
      glyphs[char].forEach((row,j)=>[...row].forEach((b,i)=>pixel(left+i*pitch,y+j*pitch,size,size,+b,o.color,1)));
      left+=pitch*6;
    }
  }
  function ageDigits(x,y,w,h,align){
    if(o.showAge)digits(age,x,y,w,h,align);
  }
  function icon(key,x,y,w,color=memory){
    const dx=w/9,s=dx/1.24;
    icons[key].forEach((row,j)=>[...row].forEach((b,i)=>pixel(x+i*dx,y+j*dx,s,s,+b,color,.75)));
  }
  function accent(item){return item?.color??(item?.phase==='future'?future:item?.phase==='present'?present:memory);}
  function cell(x,y,w,h,status,group=[],glow=.35){
    if(status==='complete')pixel(x,y,w,h,1,o.color,glow);
    if(status==='future'&&o.showFutureIntervals)pixel(x,y,w,h,0);
    if(status==='current'){
      if(o.showCurrentInterval){
        if(o.color.toUpperCase()===present)frame(x,y,w,h,marker);
        else pixel(x,y,w,h,1,marker,.65);
      }else if(o.showFutureIntervals)pixel(x,y,w,h,0);
    }
    if(group.length&&status!=='current'){
      const color=accent(group[0]);
      if(status==='future'&&!o.showFutureIntervals)return;
      frame(x,y,w,h,color);
      if(group.length>1&&w*scale*density>=8&&h*scale*density>=8)rect(x+w*.36,y+h*.36,w*.28,h*.28,color);
    }
  }
  function literal(intervals,x,y,w,h,cols,{columnMajor=false,glow=.35,group=true,decadeRows=false,decadeCols=false}={}){
    if(!intervals.length)return;
    const rows=Math.ceil(intervals.length/cols);
    const dx=w/cols,dy=h/rows;
    const groups=group?groupMilestones(shownMilestones,day=>intervalIndex(intervals,day)):new Map();
    intervals.forEach((interval,i)=>{
      const a=columnMajor?Math.floor(i/rows):i%cols,b=columnMajor?i%rows:Math.floor(i/cols);
      const cw=dx*(decadeCols&&(a+1)%10===0?.62:.81);
      const ch=dy*(decadeRows&&(b+1)%10===0?.55:.81);
      cell(x+a*dx,y+b*dy,cw,ch,intervalState(interval,m.today),groups.get(i),glow);
    });
  }
  function annual(x,y,w,h,cols){
    literal(geometry().years,x,y,w,h,cols);
  }
  function artGrid(x,y,w,h,cols,rows,fraction){
    const dx=w/cols,dy=h/rows;
    order(cols,rows,o.fillDirection).forEach(({x:i,y:j},index)=>{
      const a=rankFill(fraction,cols*rows,index);
      const actual=o.fractionalFill?a:Math.floor(a);
      const cx=x+i*dx,cy=y+j*dy,cw=dx*.81,ch=dy*.81;
      if(actual<1)pixel(cx,cy,cw,ch,0);
      if(actual>0)pixel(cx,cy,cw*actual,ch,1);
    });
  }
  function temporalRing(cx,cy,r,n,s,literalYears,color=o.color,showMarker=true){
    const positions=ringCells(n,'clockwise');
    for(const [i,{x,y}] of positions.entries()){
      const full=literalYears?i<age:i<Math.floor(progress*n);
      pixel(cx+x*r-s/2,cy+y*r-s/2,s,s,+full,color,.45);
    }
    if(showMarker&&o.showCurrentInterval&&progress<1){
      const point=ringPoint(progress,'clockwise');
      const x=cx+point.x*r,y=cy+point.y*r;
      if(o.color.toUpperCase()===present)frame(x-s*.65,y-s*.65,s*1.3,s*1.3,marker);
      else rect(x-s*.55,y-s*.55,s*1.1,s*1.1,marker,s*.55);
    }
  }
  function cycleStrip(x,y,w,h){
    const p=m.birthdayCycleProgress;
    if(p===null)return;
    const cols=12,dx=w/cols;
    for(let i=0;i<cols;i++)cell(x+i*dx,y,dx*.8,h,i<Math.floor(p*cols)?'complete':i===Math.floor(p*cols)?'current':'future');
  }
  function decadeStrip(x,y,w,h){
    const dx=w/10;
    for(let i=0;i<10;i++)cell(x+i*dx,y,dx*.81,h,i<age%10?'complete':i===age%10?'current':'future');
  }
  const decadeName=()=>groups[Math.floor(age/10)]?'YOUR '+groups[Math.floor(age/10)]:'AGES '+Math.floor(age/10)*10+'–'+(Math.floor(age/10)*10+9);
  function stats(x,y,w,h,name,amount){
    base.panel(x,y,w,h,5,surface);
    text(name,x+8,y+8,w-16,7);
    hero(count(amount),x+8,y+21,w-16,Math.min(26,h*.48));
  }
  function recordTimeline(limit,large){
    const model={...m,milestones:shownMilestones};
    const rows=timelineRows(model,limit,large&&o.showBirthEntry);
    if(rows.length===1){hero('TODAY',inset,H/2-12,W-2*inset,18);return;}
    const step=large?49:29,y0=large?48:35,x=large?27:18;
    if(large)d.rule(x+4,y0+4,1,step*(rows.length-1));
    rows.forEach((item,i)=>{
      const y=y0+i*step,c=item.phase==='birth'?o.color:accent(item);
      if(large)rect(x,y,9,9,c,1.5);
      else rect(x,y,6,18,c,1.3);
      hero(item.title.toUpperCase(),x+19,y+(large?0:3),W-104,large?11:9,'left',c);
      text(civilParts(item.day*DAY).year,W-75,y+(large?0:3),55,9,'right',c);
    });
  }
  function groupedCalendar(x,y,w,h,label){
    const years=geometry().years,step=years.length>110?5:1;
    const grouped=[];
    for(let i=0;i<years.length;i+=step)grouped.push({start:years[i].start,end:years[Math.min(years.length-1,i+step-1)].end});
    literal(grouped,x,y,w,h,Math.min(18,grouped.length),{glow:.15});
    if(!o.pureDisplay)text(label+' / '+(step===1?'YEAR GROUPS':step+'-YEAR GROUPS'),inset,H-19,W-2*inset,7);
  }
  function weeks(){
    const data=geometry(),rows=data.weeks.length,cols=data.continuous?52:53;
    const x=20,y=o.pureDisplay?22:80,w=298,h=o.pureDisplay?310:250;
    if(useGrouped({cols,rows,w,h,scale,density,forced:o.densityMode==='grouped'})){
      groupedCalendar(x,y,w,h,'WEEK CALENDAR');return;
    }
    const all=data.weeks.flat(),groups=groupMilestones(shownMilestones,day=>intervalIndex(all,day));
    const dx=w/cols,dy=h/rows;
    let i=0;
    data.weeks.forEach((row,r)=>row.forEach((interval,c)=>{
      const size=dx*.81*(data.continuous||c===52?Math.max(.35,(interval.end-interval.start)/7):1);
      const status=intervalState(interval,m.today);
      cell(x+c*dx,y+r*dy,size,dy*(o.calendarOrder==='decade-blocks'&&(r+1)%10===0?.53:.81),status,groups.get(i++),0);
    }));
    if(foot)text(data.continuous?'CONTINUOUS WEEKS / FINAL PARTIAL':'52 FULL WEEKS + FINAL PARTIAL INTERVAL',20,337,298,7);
  }
  function months(seasons){
    const data=geometry(),years=horizon.years;
    const w=seasons?298:302,x=seasons?20:18;
    const monthsByBand=seasons?Math.ceil(years/3):years;
    const bands=seasons?Math.ceil(years/monthsByBand):1;
    const top=o.pureDisplay?17:seasons?43:34;
    const h=o.pureDisplay?H-35:seasons?276:94;
    const rows=12;
    if(useGrouped({cols:monthsByBand,rows,w,h:h/bands,scale,density,forced:o.densityMode==='grouped'})){
      groupedCalendar(x,top,w,h,'MONTH CALENDAR');return;
    }
    for(let band=0;band<bands;band++){
      const i=band*monthsByBand, end=Math.min(years,i+monthsByBand), y=top+band*h/bands;
      if(seasons&&!o.pureDisplay)text('AGE '+i+'–'+(end-1),x,y,w,7);
      const yOffset=seasons&&!o.pureDisplay?14:0;
      literal(data.months.slice(i*12,end*12),x,y+yOffset,w*(end-i)/monthsByBand,h/bands-yOffset-(seasons?6:0),end-i,
        {columnMajor:true,glow:.15,decadeCols:o.calendarOrder==='decade-blocks'});
    }
    if(foot)hero(count(m.completedMonths)+' / '+count(years*12)+' MONTHS',x,H-20,w,8);
  }
  function decades(large){
    const years=geometry().years,total=Math.ceil(years.length/10);
    const cols=large?Math.min(3,total):total;
    const rows=Math.ceil(total/cols),dx=(W-inset*2)/cols,dy=large?Math.min(97,292/rows):90;
    const y0=large?42:37;
    for(let i=0;i<total;i++){
      const x=inset+i%cols*dx,y=y0+Math.floor(i/cols)*dy,w=dx-4,h=dy-4;
      base.panel(x,y,w,h,4,surface);
      const set=years.slice(i*10,i*10+10);
      if(large){
        text('AGE '+i*10+'–'+(i*10+set.length-1),x+7,y+8,w-14,7);
        literal(set,x+7,y+21,w-14,h-24,5);
      }else{
        literal(set,x+3,y+6,w-6,h-26,2);
        text(i*10+'–'+(i*10+set.length-1),x+1,y+h-13,w-2,6,'center');
      }
    }
    if(foot&&!large)hero('DECADE '+String(Math.floor(age/10)+1).padStart(2,'0')+' / '+decadeName(),inset,138,W-2*inset,8);
  }

  switch(o.layout){
    case 'age':
      ageDigits(14,34,130,82);
      if(o.showAge)hero('YEARS LIVED',14,124,130,9);
      if(foot)text(o.showBirthDate?m.profile.birth.date:'AND COUNTING',14,140,130,7);
      break;
    case 'years-mini':
      annual(14,o.pureDisplay?15:31,132,o.pureDisplay?130:106,10);
      if(foot)hero(horizonReadout(),14,142,130,8);
      break;
    case 'orbit-mini':
      temporalRing(79,81,o.pureDisplay?62:54,horizon.years,Math.min(2.8,280/horizon.years),true);
      if(!o.pureDisplay&&o.showAge){hero(age,26,57,106,35,'center');text('YEARS',26,100,106,8,'center');}
      if(foot)text(o.showHorizonPercentage?percentage(progress)+' / '+horizonLabel:horizonLabel,14,142,130,7,'center');
      break;
    case 'days-lived':
    case 'weeks-lived':
      hero(count(o.layout==='days-lived'?m.civilDays:m.continuousWeeks),14,52,130,34);
      text(o.layout==='days-lived'?'DAYS LIVED':'WEEKS LIVED',14,89,130,9);
      d.rule(14,111,130);
      if(foot){hero('STILL WRITING',14,123,130,9,'left',present);text('YOUR STORY',14,140,130,7);}
      break;
    case 'chapter':
      if(o.showChapter)digits(chapter,14,34,130,81);
      decadeStrip(14,121,132,10);
      if(foot)text('CHAPTER / YEAR OF LIFE',14,141,130,7);
      break;
    case 'birthday':
      icon('birthday',53,28,55);
      hero(birthday,14,92,130,33,'center');
      if(foot)text(m.birthdayToday?'A NEW YEAR OF LIFE':'UNTIL AGE '+(age+1),14,139,130,7,'center');
      break;
    case 'mosaic':
      artGrid(14,o.pureDisplay?15:31,132,o.pureDisplay?130:106,10,10,progress);
      if(foot)hero(o.showHorizonPercentage?percentage(progress)+' ELAPSED':horizonLabel,14,142,130,8);
      break;
    case 'decade-mini': {
      const decade=Math.floor(age/10)*10;
      for(let i=0;i<10;i++){
        const x=14+i%5*26.5,y=40+Math.floor(i/5)*42,v=decade+i,w=21.4,h=33.8;
        const state=v<age?'complete':v===age?'current':'future';
        if(state==='future'&&!o.showFutureIntervals||state==='current'&&!o.showCurrentInterval&&!o.showFutureIntervals)continue;
        cell(x,y,w,h,state);
        const lit=state==='complete'||state==='current'&&o.showCurrentInterval&&o.color!==present;
        text(v,x,y+12,w,8,'center',lit?original.background:original.secondary);
      }
      if(foot)hero(decadeName(),14,137,130,8);
      break;
    }
    case 'moment':
      if(o.showAge)hero(age+'.',14,41,130,52);
      hero(note+'.',14,104,130,10,'left',present);
      if(foot)text(o.showPersonalMessage&&m.profile.personalMessage?m.profile.personalMessage:'ONE DAY AT A TIME.',14,137,130,7);
      break;
    case 'existence':
    case 'now':
      ageDigits(18,36,125,81);
      if(o.showAge)text('YEARS LIVED',18,127,125,9);
      d.rule(151,32,.7,108);
      if(o.layout==='existence'&&horizon){
        annual(166,38,154,73,15);
        if(foot&&o.showChapter)hero('CHAPTER '+chapter,166,119,154,10);
        if(foot)text(o.showBirthDate?m.profile.birth.date:horizonLabel,166,138,154,7);
      }else{
        text(o.layout==='now'?'NEXT BIRTHDAY':'CURRENT YEAR',170,38,148,8);
        hero(o.layout==='now'?birthday:o.showChapter?'CHAPTER '+chapter:note,170,57,148,23);
        cycleStrip(170,97,150,14);
        if(foot)text(o.showBirthDate?m.profile.birth.date:m.birthdayToday?'A NEW YEAR OF LIFE':note,170,129,148,8,'left',present);
      }
      break;
    case 'years':
    case 'birthdays':
      annual(18,o.pureDisplay?16:36,302,o.pureDisplay?127:87,18);
      if(foot)hero(!o.showAge?horizonLabel:o.layout==='birthdays'?age+' BIRTHDAYS / NEXT AGE '+(age+1):age+' YEARS LIVED',18,138,302,9);
      break;
    case 'months': months(false);break;
    case 'decades': decades(false);break;
    case 'orbit':
      temporalRing(o.pureDisplay?169:79,83,o.pureDisplay?63:55,horizon.years,Math.min(2.8,290/horizon.years),true);
      if(!o.pureDisplay){
        if(o.showAge){hero(age,26,60,106,34,'center');text('YEARS',26,100,106,8,'center');}
        text('AGE HORIZON / '+horizon.years,157,46,162,8);
        hero(o.showHorizonPercentage?percentage(progress):o.showAge?age+' / '+horizon.years:horizon.years+' YEARS',157,67,162,31);
        if(foot)text(note,157,118,162,8);
      }
      break;
    case 'journey': {
      const x=20,y=o.pureDisplay?114:95,w=298,a=o.pureDisplay?72:48,n=45;
      for(let i=0;i<=n;i++){
        const u=i/n;
        pixel(x+w*u-2.65,y-a*Math.sin(Math.PI*u)-2.65,5.3,5.3,+(i<Math.floor(progress*n)||progress===1));
      }
      if(o.showCurrentInterval&&progress<1){
        const px=x+w*progress,py=y-a*Math.sin(Math.PI*progress);
        rect(px-3.4,py-3.4,6.8,6.8,marker,3.4);
      }
      if(!o.pureDisplay&&o.showAge)hero(age+' YEARS',92,91,154,22,'center');
      if(foot){text('BIRTH',18,139,72,7);text('AGE '+horizon.years+' / HORIZON',184,139,136,7,'right');}
      break;
    }
    case 'perspective':
      [['YEARS',o.showAge?age:null],['MONTHS',m.completedMonths],['WEEKS',m.continuousWeeks],['DAYS',m.civilDays]]
        .forEach(([name,amount],i)=>stats(18+i%2*154,32+Math.floor(i/2)*59,148,54,name,amount));
      break;
    case 'chapters': recordTimeline(4,false);break;
    case 'continuum':
      artGrid(18,o.pureDisplay?15:36,302,o.pureDisplay?130:87,20,5,progress);
      if(foot)hero(o.showHorizonPercentage?percentage(progress)+' ELAPSED':horizonLabel,18,138,302,9);
      break;
    case 'duality':
      artGrid(18,o.pureDisplay?16:34,140,o.pureDisplay?126:94,9,10,progress);
      artGrid(172,o.pureDisplay?16:34,148,o.pureDisplay?126:94,9,10,1-progress);
      if(foot){
        text((o.showHorizonPercentage?percentage(progress)+' ':'')+'LIVED',18,139,140,7);
        text((o.showHorizonPercentage?percentage(1-progress)+' ':'')+'HORIZON AHEAD',172,139,148,7);
      }
      break;
    case 'life-calendar':
      if(!o.pureDisplay){
        hero(count(m.continuousWeeks)+' WEEKS',20,36,298,20);
        text((m.profile.visualization.weekMode==='continuous'?'CONTINUOUS WEEK ROWS':'BIRTHDAY-YEAR ROWS')+' / '+horizon.years+' YEARS',20,64,298,7);
      }
      weeks();break;
    case 'atlas':
    case 'reflection': {
      ageDigits(20,45,145,92);
      if(o.showAge)text('YEARS LIVED',180,54,137,10);
      if(o.showChapter)hero('CH. '+chapter,180,75,137,19);
      hero(note,180,107,137,8,'left',present);
      d.rule(20,145,298);
      if(o.layout==='atlas'){
        if(horizon)annual(20,162,298,66,18);
        else{
          text('YOUR CURRENT YEAR OF LIFE',20,164,298,8);
          cycleStrip(20,185,298,15);
        }
        const values=[['MONTHS',m.completedMonths],['WEEKS',m.continuousWeeks],['DAYS',m.civilDays],
          horizon&&o.showHorizonPercentage?['HORIZON',percentage(progress)]:['EXTRA DAYS',m.extraDays]];
        values.forEach(([name,v],i)=>{
          const x=20+i%2*153,y=241+Math.floor(i/2)*49;
          if(typeof v==='string'){
            base.panel(x,y,145,44,5,surface);
            text(name,x+8,y+7,129,7);hero(v,x+8,y+18,129,18);
          }else stats(x,y,145,44,name,v);
        });
      }else{
        text('YOUR CURRENT YEAR OF LIFE',20,163,298,8);
        cycleStrip(20,184,298,15);
        const recent=shownMilestones.filter(a=>a.phase==='memory').at(-1);
        const goal=shownMilestones.find(a=>a.phase==='future');
        const entries=[recent&&['A MEMORY',recent.title,memory],goal&&['A GOAL',goal.title,future],
          o.showPersonalMessage&&m.profile.personalMessage&&['A REMINDER',m.profile.personalMessage,present]].filter(Boolean);
        entries.forEach(([label,value,c],i)=>{
          text(label,20,226+i*38,298,8,'left',c);
          hero(value,20,239+i*38,298,10);
        });
      }
      break;
    }
    case 'century':
      annual(20,o.pureDisplay?22:42,300,o.pureDisplay?308:284,10);
      if(foot){hero(horizonReadout(),20,335,142,8);text('ONE PIXEL / ONE YEAR',170,336,148,7,'right');}
      break;
    case 'chronicle':recordTimeline(6,true);break;
    case 'decades-dashboard':decades(true);break;
    case 'eternity':
      temporalRing(169,177,133,horizon.years,Math.min(5.6,615/horizon.years),true);
      temporalRing(169,177,111,120,3.6,false,future,false);
      if(!o.pureDisplay&&o.showAge){ageDigits(101,129,136,86,'center');hero('YEARS LIVED',84,227,170,9,'center');}
      if(foot){
        text(o.showHorizonPercentage?percentage(progress)+' / AGE '+horizon.years:horizonLabel,84,250,170,8,'center');
        text('A LIFETIME, ONE PIXEL AT A TIME',20,335,298,7,'center');
      }
      break;
    case 'seasons':months(true);break;
  }
  if(o.demo)text('DEMO',W-70,H-12,50,6,'right');
  if(o.showBranding&&!o.pureDisplay)text('tilo.',inset,H-12,40,6);
  return [...base.commands(),...d.commands()];
}
module.exports={render};
