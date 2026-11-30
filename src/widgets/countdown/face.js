const { renderFace } = require('../../rendering/overrides');
const {drawing}=require('../../rendering/drawing');
const {resolveGlyphs}=require('../../typography/glyphs');
const {order,sand}=require('../../components/matrix');
const {ringCells,ringPoint,rankFill}=require('../../components/radial');
const {formatDuration,visualDuration,urgency,calendarCells,categories}=require('./model');
const {DAY,pad}=require('./time');
const {original: originalTokens,editions: originalEditions}=require('./config');
const icons=require('./icons');
const ice='#BEDCFF', amber='#FFB45E', green='#74FF98', lavender='#C7B5FF', red='#FF7373';
const panel='#101010';
const upper=value=>String(value??'').toUpperCase();
const SPACING={small:14,medium:18,large:20};

function render(o,m,width,height,density=2){
  return renderFace('countdown', o, m, width, height, density,
    () => renderDefault(o, m, width, height, density));
}

function renderDefault(o,m,width,height,density=2){
  const original = o.theme?.tokens ?? originalTokens;
  const glyphs = resolveGlyphs(o);
  const surface = original.surface ?? panel;
  const editions = o.theme?.editions ?? originalEditions;
  const [W,H]=o.referenceSize, inset=SPACING[o.family], face=drawing(o,width,height,density);
  const backdrop=drawing(o,width,height,density);
  const e=m.primary,j=e?.journey,spec=o.spec;
  const head=o.showHeader&&!o.pureDisplay,foot=o.showFooter&&!o.pureDisplay;
  const current=o.color.toUpperCase()===green?original.white:green;
  const text=(value,x,y,w,font=8,align='left',color=original.secondary)=>face.label(upper(value),x,y,w,font,align,color);
  const hero=(value,x,y,w,font=26,align='left',color=o.color)=>text(value,x,y,w,font,align,color);
  const rect=(x,y,w,h,color=panel,radius=0)=>face.rectangle(x,y,w,h,color,1,radius);
  const pixel=(x,y,w,h,value=1,color=o.color,glow=.35)=>face.led(x,y,w,h,value,o.roundness*Math.min(w,h),color,o.glow*glow);
  const frame=(x,y,w,h,color)=>{
    rect(x,y,w,.8,color);rect(x,y+h-.8,w,.8,color);rect(x,y,.8,h,color);rect(x+w-.8,y,.8,h,color);
  };
  const divider=(x,y,w,h)=>face.rule(x,y,w,h);
  const heading=()=>text('COUNTDOWN / '+o.layout.replace(/-/g,' '),inset,14,W-inset*2,8);
  const number=n=>o.showLeadingZeros?pad(n):String(n);
  const marker=(x,y,r)=>rect(x-r,y-r,r*2,r*2,current,r);
  const pct=value=>(value*100).toFixed(2)+'% '+upper(o.direction);
  const quantity=event=>event?.journey?(o.direction==='remaining'?event.journey.remainingFraction:event.journey.progress):null;
  const colorOf=event=>editions[event.event.appearance.palette??categories[event.event.category]]??original.white;
  const eventName=(event,fallback)=>o.showEventName?event?.event.title??fallback:fallback;
  function formatDate(event){
    if(!event||!Number.isFinite(event.targetMs))return '';
    const dateOnly=event.event.time.kind==='calendar-date';
    const hourCycle=o.dateTimeFormat==='12h'?'h12':o.dateTimeFormat==='24h'?'h23':undefined;
    return new Intl.DateTimeFormat(undefined,{timeZone:event.timezone,month:'short',day:'numeric',year:'numeric',
      ...(dateOnly?{}:{hour:'numeric',minute:'2-digit',hourCycle}),...(dateOnly?{timeZone:'UTC'}:{})}).format(dateOnly?event.targetDay*DAY:event.targetMs);
  }
  function metric(event,since=false,dayOnly=false){
    if(!event||event.status==='unavailable')return {value:'DATE',short:'DATE',unit:'INVALID DATE',secondary:''};
    if(event.status==='archived')return {value:'DONE',short:'DONE',unit:'ARCHIVED',secondary:''};
    if(event.status==='not-started'||since&&event.targetMs>m.now)return {value:'SOON',short:'SOON',unit:'NOT STARTED',secondary:''};
    if(!since&&event.status==='reached')return {value:'NOW',short:'NOW',unit:'TARGET REACHED',secondary:''};
    if(!since&&event.status==='completed')return {value:'DONE',short:'DONE',unit:'TARGET PASSED',secondary:''};
    const countUp=since||event.status==='count-up';
    const duration=countUp?event.elapsedSinceTargetMs:event.remainingMs;
    const civil=countUp?event.calendarDaysSince:event.calendarDaysRemaining;
    const time=formatDuration(duration,countUp,dayOnly?'day':'minute');
    const days=civil??time.days;
    if(civil!==null||days||!o.adaptiveUnits){
      const v=number(days);
      return {value:v,short:v+'D',unit:countUp?'DAYS SINCE':'DAYS REMAINING',
        secondary:civil!==null||dayOnly?'':number(time.hours)+'H '+number(time.minutes)+'M',time};
    }
    const useHours=time.hours>0;
    const v=number(useHours?time.hours:time.minutes);
    return {value:v,short:v+(useHours?'H':'M'),unit:(useHours?'HOURS':'MINUTES')+(countUp?' SINCE':' REMAINING'),
      secondary:useHours?number(time.minutes)+'M':'',time};
  }
  function digits(value,x,y,w,h,color=o.color,align='left'){
    if(!/^[0-9]+$/.test(value)){hero(value,x,y,w,Math.min(44,h*.58),align,color);return;}
    const px=Math.min(w/(value.length*6-1),h/7),py=Math.min(h/7,px*1.12),s=Math.min(px,py)/1.24;
    const span=(value.length*6-2)*px+s;
    const left=x+(align==='center'?(w-span)/2:align==='right'?w-span:0);
    [...value].forEach((digit,index)=>glyphs[digit].forEach((row,j)=>[...row].forEach((v,i)=>{
      pixel(left+(index*6+i)*px,y+j*py,s,s,+v,color,1);
    })));
  }
  function bitmap(event,x,y,span){
    if(!o.showEventIcon||!event)return;
    const pitch=span/9,s=pitch/1.24,color=event.event.appearance.iconColor??lavender;
    icons[event.event.icon].rows.forEach((row,j)=>[...row].forEach((v,i)=>pixel(x+i*pitch,y+j*pitch,s,s,+v,color,.75)));
  }
  function grid(x,y,w,h,cols,rows,fraction,kind='horizontal',color=o.color){
    if(fraction===null||!o.showProgress)return;
    const dx=w/cols,dy=h/rows,cw=dx*.81,ch=dy*.82;
    order(cols,rows,kind).forEach(({x:i,y:j},k)=>{
      const a=rankFill(fraction,cols*rows,k);
      const fill=o.fractionalFill?a:Math.floor(a);
      const left=x+i*dx,top=y+j*dy;
      if(fill<1)pixel(left,top,cw,ch,0);
      if(fill>0)pixel(left,top,cw*fill,ch,1,color,.35);
    });
  }
  function orbit(cx,cy,r,n,s,event,color=o.color,mark=true,dots=false){
    const fraction=quantity(event);
    if(fraction===null||!o.showProgress)return;
    ringCells(n,o.orbitDirection).forEach(({x,y},i)=>{
      const v=rankFill(fraction,n,i);
      pixel(cx+x*r-s/2,cy+y*r-s/2,s,s,o.fractionalFill?v:Math.floor(v),color,dots?.25:.45);
    });
    if(mark&&o.showCurrentPosition&&event.journey.progress<1){
      const p=ringPoint(event.journey.progress,o.orbitDirection);
      marker(cx+p.x*r,cy+p.y*r,s*.65);
    }
  }
  function hourglass(cx,y,s){
    if(!j||!o.showProgress)return;
    const glass=sand(j.progress);
    const dx=s*1.24,dy=s*1.38;
    for(const [cells,offset] of [[glass.upper,0],[glass.lower,6]]){
      for(const cell of cells){
        const {row,col,count,fill}=cell;
        const x=cx+(col-(count-1)/2)*dx-s/2,top=y+(row+offset)*dy;
        pixel(x,top,s,s,fill===1?1:0,o.color,.5);
        if(fill>0&&fill<1)pixel(x,top,s,s,fill,o.color,.5);
      }
    }
    if(o.showNeckPixel)pixel(cx-s/2,y+5*dy,s,s,+glass.neck,current,.65);
  }
  function arc(x,y,w,amplitude){
    if(!j||!o.showProgress)return;
    for(let i=0;i<=24;i++){
      const p=i/24,s=7.3;
      const a=i===24?+(j.progress===1):rankFill(j.progress,24,i);
      pixel(x+w*p-s/2,y-amplitude*Math.sin(Math.PI*p)-s/2,s,s,o.fractionalFill?a:Math.floor(a));
    }
    const p=j.progress;
    if(o.showCurrentPosition&&p<1)rect(x+w*p-4,y-amplitude*Math.sin(Math.PI*p)-4,8,8,amber,1);
  }
  function eventRow(row,x,y,w,detail='UPCOMING EVENT'){
    const c=colorOf(row);
    rect(x,y,4,25,c,1.2);
    hero(eventName(row,'EVENT'),x+14,y+2,w-95,11,'left',original.white);
    text(detail,x+14,y+17,w-95,6);
    hero(metric(row).short,x+w-78,y+2,78,21,'right',c);
  }
  function textStatus(label){
    if(head)heading();
    hero(label,inset,H/2-14,W-2*inset,22,'center');
    return face.commands();
  }
  if(o.setupError)return textStatus('SETUP');
  if(!e&&!['timeline','chronicle','command-center'].includes(o.layout))return textStatus('SETUP');
  if(e?.status==='unavailable'&&spec.eventCount===1)return textStatus('DATE');
  if(spec.requiresJourney&&!j)return textStatus('START?');
  if(head)heading();
  const f=quantity(e),k=metric(e),p=f===null?'':pct(f);
  switch(o.layout){
    case 'epoch':
      digits(k.value,18,35,137,77);
      divider(169,32,.7,94);
      text(k.unit,18,120,135);
      if(k.secondary){
        const parts=k.secondary.split(' ');
        const hours=k.time.days?parts[0]:k.short,minutes=k.time.days?parts[1]:parts[0];
        hero(hours,187,46,130,31);
        hero(minutes,187,98,130,22,'left',ice);
      }else {
        hero(eventName(e,k.unit),187,54,130,14);
        if(o.showEventDate)text(formatDate(e),187,98,130);
      }
      if(j)grid(18,137,303,12,48,1,f);
      break;
    case 'journey':
      grid(18,o.pureDisplay?15:34,304,o.pureDisplay?130:86,20,5,f,o.fillDirection);
      if(foot)hero(p,18,137,280,10);
      break;
    case 'orbit':
      orbit(o.pureDisplay?169:81,82,o.pureDisplay?62:53,60,4,e);
      if(!o.pureDisplay){
        hero(k.value,35,62,92,31,'center');text(k.unit,31,101,100,7,'center');
        divider(151,34,.7,103);
        text('JOURNEY '+upper(o.direction),170,44,145);
        hero((f*100).toFixed(2)+'%',169,58,150,29);
        if(foot)hero(eventName(e,''),169,121,150,12,'left',ice);
      }
      break;
    case 'hourglass':
      hourglass(o.pureDisplay?169:80,o.pureDisplay?21:34,o.pureDisplay?8:7);
      if(foot){
        hero(k.short,157,47,163,37);
        text(k.secondary?k.secondary+' LEFT':k.unit,157,91,163);
        hero(eventName(e,''),157,119,163,10,'left',ice);
      }
      break;
    case 'chronos': {
      const countdown=e.status==='active'||e.status==='count-up';
      const values=countdown&&k.time?[e.calendarDaysRemaining??k.time.days,k.time.hours,k.time.minutes]:null;
      if(values)values.forEach((v,i)=>{
        digits(number(v),18+i*105,48,92,57);
        text(['DAYS','HOURS','MINUTES'][i],18+i*105,116,92,9,'center');
      });
      else hero(k.value,18,57,302,39,'center');
      break;
    }
    case 'horizon':
      arc(21,o.pureDisplay?119:111,296,o.pureDisplay?84:65);
      if(foot){hero(k.short,102,69,134,28,'center');text('START',18,128,90);text('TARGET',224,128,96,8,'right',ice);text((j.progress*100).toFixed(2)+'% ELAPSED',96,142,146,7,'center');}
      break;
    case 'milestone':
      bitmap(e,26,37,99);
      hero(k.short,146,60,174,39);
      if(foot)text(o.showEventName?eventName(e,'EVENT'):o.showEventDate?formatDate(e):'',146,106,174,9);
      break;
    case 'timeline':
      if(m.next.length)m.next.slice(0,3).forEach((row,i)=>eventRow(row,18,35+i*39,302));
      else return textStatus('EMPTY');
      break;
    case 'since': {
      const since=metric(e,true);
      digits(since.value,18,40,153,71);
      text(since.unit,18,125,151);
      divider(185,32,.7,108);
      text(eventName(e,'MEMORY'),200,56,120,9);
      hero(since.short,200,76,120,19,'left',lavender);
      if(foot)hero(since.value==='SOON'?'NOT STARTED':'AND COUNTING',200,124,120,9);
      break;
    }
    case 'duality':
      [e,m.dashboard[0]??m.next.find(row=>row.id!==e.id)].forEach((row,i)=>{
        const x=18+i*170;
        if(!row){text('EMPTY',x,65,131);return;}
        const v=metric(row);
        text(eventName(row,'EVENT'),x,34,132,8);
        digits(v.value,x,49,132,69,i?colorOf(row):o.color);
        text(v.unit,x,130,132,8);
      });
      divider(169,34,.7,104);
      break;
    case 'days':
      digits(k.value,14,37,130,78);
      text(k.unit,14,122,130,8);
      if(foot)text(k.secondary?k.secondary+' LEFT':o.showEventDate?formatDate(e):'',14,140,130,7,'left',lavender);
      break;
    case 'orbit-mini':
      orbit(79,o.pureDisplay?79:82,o.pureDisplay?62:54,48,4.8,e);
      if(foot){hero(k.value,40,64,78,32,'center');text(k.unit,33,102,92,7,'center');text(p,14,141,130,7,'center');}
      break;
    case 'mosaic':
      grid(14,o.pureDisplay?15:32,132,o.pureDisplay?130:105,10,10,f,o.fillDirection);
      if(foot)hero(p,14,140,130,9);
      break;
    case 'sand':
      hourglass(79,o.pureDisplay?23:29,o.pureDisplay?8:7);
      if(foot)hero(/^[0-9]/.test(k.short)?k.short+' LEFT':k.short,14,139,130,9,'center');
      break;
    case 'moment':
      bitmap(e,52,30,55);
      hero(k.short,14,94,130,34,'center');
      if(foot)text(eventName(e,'EVENT'),14,139,130,8,'center');
      break;
    case 'since-mini': {
      const since=metric(e,true);
      digits(since.value,14,39,130,66);
      text(since.unit,14,119,130);
      if(foot)text(since.value==='SOON'?'NOT STARTED':'AND COUNTING',14,139,130,7,'left',lavender);
      break;
    }
    case 'stack':
      if(o.showProgress){
        const w=o.pureDisplay?102:53,x=o.pureDisplay?28:14;
        for(let i=0;i<24;i++){
          const y=(o.pureDisplay?139:130)-i*(o.pureDisplay?5.1:4.2);
          const a=rankFill(f,24,i),v=o.fractionalFill?a:Math.floor(a);
          if(v<1)pixel(x,y,w,3.4,0);
          if(v>0)pixel(x,y,w*v,3.4);
        }
      }
      if(foot){
        hero(k.value,79,43,65,24);text(k.unit,79,73,65);
        hero((f*100).toFixed(2)+'%',79,96,65,15,'left',ice);text(o.direction,79,116,65);
      }
      break;
    case 'deadline': {
      const level=urgency(e,o), statusColor=level==='critical'?red:level==='approaching'?amber:e.status==='reached'||e.status==='completed'?green:o.color;
      hero(k.short,14,43,130,42,'left',statusColor);
      text(eventName(e,'DEADLINE'),14,86,130,9);
      hero(k.secondary,14,102,130,21);
      if(foot||level!=='none')text(level==='none'?k.unit:level,14,139,130,8,'left',statusColor);
      break;
    }
    case 'observatory':
    case 'momentum':
      text(eventName(e,'EVENT'),20,41,298,11,'left',ice);
      digits(k.value,20,65,148,91);
      text(k.unit==='DAYS REMAINING'?'DAYS LEFT':k.unit,182,92,136,11);
      hero(k.secondary,182,113,136,21);
      if(j){text(o.direction,20,173,135);hero((f*100).toFixed(2)+'%',180,173,138,10,'right');grid(20,192,300,50,20,5,f);}
      if(o.layout==='momentum'){
        e.event.milestones.slice(0,3).forEach((milestone,i)=>{
          const y=265+i*27;
          text(milestone.title,20,y,181,10);
          hero(milestone.state==='completed'?'DONE':milestone.state,205,y,113,11,'right',milestone.state==='completed'?green:o.color);
        });
      }else m.dashboard.slice(0,3).forEach((row,i)=>{
        text(eventName(row,'EVENT'),20,265+i*27,202,9);
        hero(metric(row).short,220,263+i*27,98,11,'right',colorOf(row));
      });
      break;
    case 'atlas':
      orbit(169,177,133,100,5.2,e);
      orbit(169,177,111,48,4,e,ice,false,true);
      if(!o.pureDisplay){
        text(eventName(e,'EVENT'),92,121,154,9,'center');
        digits(k.value,100,143,138,68,o.color,'center');
        text(k.unit,93,225,152,8,'center');
        hero(p,93,241,152,13,'center');
      }
      break;
    case 'calendar': {
      const data=calendarCells(e,o.weekStart);
      hero(data.days<0?'DONE':data.days===0?'NOW':data.days+' DAYS',20,42,298,28);
      text(eventName(e,'TARGET')+' / CALENDAR MODE',20,80,298,9);
      if(data.columns===7&&data.days>=0){
        const days=['S','M','T','W','T','F','S'];
        for(let i=0;i<7;i++)text(days[(i+o.weekStart)%7],20+i*43,102,36,8,'center');
      }
      const cols=data.columns,rows=Math.ceil(data.cells.length/cols),dx=300/cols,dy=Math.min(28,199/rows);
      data.cells.forEach((cell,i)=>{
        if(cell.blank)return;
        const x=20+i%cols*dx,y=118+Math.floor(i/cols)*dy;
        rect(x,y,dx-5,dy-5,original.inactive,2);
        if(cell.today)frame(x,y,dx-5,dy-5,current);
        if(cell.target)frame(x+.9,y+.9,dx-6.8,dy-6.8,amber);
        hero(cell.label,x,y+(dy-13)/2,dx-5,cols>8?8:10,'center');
      });
      if(foot&&data.days<0)text(o.showEventDate?formatDate(e):'TARGET PASSED',20,326,298,8);
      else if(foot)text(data.days+'-DAY INTERVAL / '+(data.label==='BOUNDARY DATES'?data.days+1+' ':'')+data.label,20,326,298,8);
      break;
    }
    case 'command-center': {
      const rows=[e,...m.dashboard].filter(Boolean).slice(0,4);
      if(!rows.length)return textStatus('EMPTY');
      rows.forEach((row,i)=>{
        const x=20+i%2*153,y=43+Math.floor(i/2)*145,c=colorOf(row);
        backdrop.panel(x,y,145,135,8,surface);
        text(eventName(row,'EVENT'),x+12,y+17,121,9);
        hero(metric(row).short,x+12,y+43,121,32,'left',c);
        grid(x+12,y+83,122,25,12,2,quantity(row),'horizontal',c);
        text(metric(row).unit,x+12,y+114,121,7);
      });
      break;
    }
    case 'chronicle': {
      const rows=[...m.history,null,...m.future];
      if(rows.length<2)return textStatus('EMPTY');
      divider(31,53,1,(rows.length-1)*49);
      rows.forEach((row,i)=>{
        const y=48+i*49,c=row?colorOf(row):green;
        rect(27,y,9,9,c,2);
        hero(eventName(row,row?'MILESTONE':'TODAY'),48,y-1,173,11,'left',c);
        text(row?row.targetMs<m.now?'MEMORY':'UPCOMING MILESTONE':'PRESENT',48,y+17,173,7);
        const value=row?(row.targetMs<m.now?metric(row,true).short+' AGO':metric(row).short+' LEFT'):'NOW';
        hero(value,216,y,102,12,'right',c);
      });
      break;
    }
  }
  const level=urgency(e,o);
  if(level!=='none'&&o.layout!=='deadline')text(level, W-106,14,88,7,'right',level==='critical'?red:amber);
  if(o.demo)text('DEMO',W-72,H-12,54,6,'right');
  if(o.showBranding)text('tilo.',inset,H-12,37,6);
  return [...backdrop.commands(),...face.commands()];
}
module.exports={render};
