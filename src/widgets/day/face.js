const { renderFace } = require('../../rendering/overrides');
const {drawing}=require('../../rendering/drawing');
const {resolveGlyphs}=require('../../typography/glyphs');
const {original: originalTokens}=require('./config');
const {percentage,durations,cells,dimensions,order,sand,parseClock}=require('./engine');
const {icons}=require('./icons');
const {clamp,minute}=require('../../core/units');

const current='#74FF98', sleep='#C7B5FF', outside='#322A48', amber='#FFB45E', ice='#BEDCFF';
const modes={'full-day':'MIDNIGHT TO MIDNIGHT','waking-hours':'WAKING WINDOW','working-hours':'WORKING WINDOW',custom:'CUSTOM WINDOW'};
const dash=['000','000','000','111','000','000','000'];
const names={continuum:'CONTINUUM',meridian:'MERIDIAN',hourglass:'HOURGLASS',horizon:'HORIZON',duality:'DUALITY',
  awake:'AWAKE','grid-144':'GRID 144',pulse:'PULSE',percent:'PERCENT','orbit-mini':'ORBIT MINI','mosaic-mini':'MOSAIC MINI',
  remaining:'REMAINING',sand:'SAND','awake-mini':'AWAKE MINI',stack:'STACK',quadrant:'QUADRANT'};

function render(o,m,width,height,density=2){
  return renderFace('day', o, m, width, height, density,
    () => renderDefault(o, m, width, height, density));
}

function renderDefault(o,m,width,height,density=2){
  const original = o.theme?.tokens ?? originalTokens;
  const glyphs = resolveGlyphs(o);
  const [W,H]=o.referenceSize;
  const stateStatus=m.state==='invalid'?'SETUP / CHECK TIME WINDOW':m.phaseError?'SETUP / CHECK FOUR PHASES':
    m.state==='before'?'WAITING'+(o.showNextWindowStart&&m.nextStart?' / STARTS '+m.c.time(m.nextStart):''):
      m.state==='complete'?'WINDOW COMPLETE'+(o.showNextWindowStart&&m.nextStart?' / NEXT '+m.c.time(m.nextStart):''):
        m.c.fallback?'DEVICE TIMEZONE':'';
  const status=[stateStatus,o.demo?'DEMO':''].filter(Boolean).join(' / ');
  const d=drawing(o,width,status?height*0.92:height,density);
  const {led,rectangle,rule,physicalPixel}=d;
  const head=o.showHeader&&!o.pureDisplay,foot=o.showFooter&&!o.pureDisplay;
  const marker=o.color.toUpperCase()===current?original.white:current;
  const text=(value,x,y,w,size=9,align='left',color=original.secondary)=>
    d.label(String(value??''),x,y,w,size,align,color);
  const light=(value,x,y,w,size=12,align='left',color=o.color)=>text(value,x,y,w,size,align,color);
  const pad=n=>o.showLeadingZeros?String(n).padStart(2,'0'):String(n);
  const pct=o.showPercentage?percentage(o.direction==='remaining'?1-m.fraction:m.fraction,o.percentagePrecision)+'%':'';
  const metric=o.direction==='remaining'?'REMAINING':'ELAPSED';
  const starts=o.timeFormat==='12h'&&m.start!=null?m.c.time(m.start):m.startText;
  const ends=o.timeFormat==='12h'&&m.end!=null?m.c.time(m.end):m.endText;
  const duration=(ms,remaining=false,showMinutes=o.showMinutes)=>{
    const v=durations(ms,remaining);
    if(o.adaptiveUnits&&v.total<60)return pad(v.total)+'M';
    return pad(v.hours)+'H'+(showMinutes?' '+pad(v.minutes)+'M':'');
  };
  const elapsed=duration(m.elapsed,false);
  const remaining=duration(m.remaining,true);
  const pulse=(x,y,w,h,on,color=o.color,glow=1)=>led(x,y,w,h,on,Math.min(w,h)*o.roundness,color,o.glow*glow);
  function border(x,y,w,h,color,r=2){
    rectangle(x,y,w,h,color,1,r);
    const edge=Math.max(physicalPixel,Math.min(w,h)*0.11);
    if(w>edge*2&&h>edge*2)rectangle(x+edge,y+edge,w-2*edge,h-2*edge,original.background,1,Math.max(0,r-edge));
    return edge;
  }
  function cell(x,y,w,h,v,{color=o.color,kind='horizontal',glow=0.3,now=false,base,fractional=o.fractionalFill}={}){
    let radius=Math.min(w,h)*o.roundness;
    if(now){
      const edge=border(x,y,w,h,marker,Math.max(0.6,radius));
      if(w<=edge*2||h<=edge*2)return;
      x+=edge;y+=edge;w-=edge*2;h-=edge*2;radius=Math.max(0,radius-edge);
    }else if(base || o.showInactivePixels)rectangle(x,y,w,h,base||original.inactive,1,radius);
    const fill=fractional?v:v>=1?1:0;
    if(!(fill>0))return;
    const ww=kind==='horizontal'?w*fill:w;
    const hh=kind==='vertical'?h*fill:h;
    // Render the partial core within the original rounded cell.
    if(ww*density<0.55||hh*density<0.55)return;
    const yy=y+h-hh;
    const r=Math.min(radius,ww/2,hh/2);
    if(fill===1 && !now){
      const strength=o.glow*glow;
      if(strength>0){
        const bleed=Math.min(w,h)*0.17;
        rectangle(x-bleed,y-bleed,w+2*bleed,h+2*bleed,color,strength*o.brightness*0.30,r+bleed);
      }
    }
    rectangle(x,yy,ww,hh,color,o.brightness,r);
  }
  function digits(value,x,y,w,h,max,suffix='',color=o.color){
    const src=String(value);
    const maps=Array.from(src,char=>glyphs[char]||(char==='.'?['0','0','0','0','0','0','1']:dash));
    const widths=maps.map(rows=>(rows[0].length-1)*1.24+1);
    const units=widths.reduce((a,b)=>a+b,0)+(maps.length-1)*1.48;
    const labelWidth=suffix?Math.min(24,w*0.20):0;
    if(!units)return;
    const dot=Math.min(max,(w-labelWidth-2)/units,h/8.44);
    let px=x+(w-units*dot-labelWidth)/2;
    const py=y+(h-8.44*dot)/2;
    maps.forEach((rows,i)=>{
      rows.forEach((row,j)=>Array.from(row).forEach((v,k)=>{
        if(src[i]!=='.'||v==='1')pulse(px+k*1.24*dot,py+j*1.24*dot,dot,dot,Number(v),color,1);
      }));
      px+=(widths[i]+1.48)*dot;
    });
    if(suffix)light(suffix,px-1.48*dot+1,py+dot*4.55,labelWidth,18,'center',color);
  }
  function paintCells(p,n,x,y,w,h,cols,rows,pattern=o.fillDirection,color=o.color,glow=0.30,indicator=m.state==='active'){
    const positions=order(cols,rows,pattern);
    const stepX=w/cols,stepY=h/rows;
    cells(p,n,o.direction).forEach((value,i)=>{
      const pt=positions[i];
      if(!pt)return;
      cell(x+pt.x*stepX,y+pt.y*stepY,stepX*0.81,stepY*0.81,value.fill,
        {color,glow,now:indicator&&o.showCurrentInterval&&value.current});
    });
  }
  function matrix(x,y,w,h){
    const n=o.resolution;
    const [cols,rows]=dimensions(n,o.family);
    paintCells(m.fraction,n,x,y,w,h,cols,rows);
  }
  function strip(x,y,w,h,n,vertical=false){
    const step=(vertical?h:w)/n;
    const reverse=vertical?o.stackDirection==='top-down':o.barDirection==='reverse';
    cells(m.fraction,n,o.direction).forEach((v,i)=>{
      const j=reverse?n-i-1:i;
      const px=vertical?x:x+j*step,py=vertical?y+(n-j-1)*step:y;
      cell(px,py,vertical?w:step*0.79,vertical?step*0.79:h,v.fill,
        {kind:vertical?'vertical':'horizontal',glow:0.25,now:m.state==='active'&&o.showCurrentInterval&&v.current});
    });
  }
  function orbit(cx,cy,r,size){
    const n=48;
    const s=Math.min(size,2*r*Math.sin(Math.PI/n)*0.69);
    cells(m.fraction,n,o.direction).forEach((v,i)=>{
      const angle=-Math.PI/2+(o.orbitDirection==='clockwise'?1:-1)*2*Math.PI*i/n;
      cell(cx+r*Math.cos(angle)-s/2,cy+r*Math.sin(angle)-s/2,s,s,v.fill,
        {glow:0.40,now:m.state==='active'&&o.showCurrentInterval&&v.current});
    });
  }
  function hourglass(cx,y,maxW,maxH){
    const state=sand(m.fraction);
    const step=Math.min(maxW/11,maxH/11);
    const size=step*0.79;
    for(const [bank,offset] of [[state.upper,0],[state.lower,6]]){
      bank.forEach(({row,col,count,fill})=>{
        const px=cx+(col-(count-1)/2)*step-size/2;
        cell(px,y+(row+offset)*step,size,size,fill,{kind:'vertical',glow:0.5,fractional:true});
      });
    }
    if(o.showNeckPixel){
      const active=state.neck&&m.state==='active';
      pulse(cx-size/2,y+5*step,size,size,active?1:0,marker,0.65);
    }
  }
  function fullDaySchedule(x,y,w,h){
    const start=parseClock(m.startText),end=parseClock(m.endText);
    for(let i=0;i<48;i++){
      const t=m.midnight+(m.nextMidnight-m.midnight)*(i+0.5)/48;
      const fields=m.c.parts(t);
      const mins=fields.hour*60+fields.minute;
      const within=start<=end?mins>=start&&mins<end:mins>=start||mins<end;
      const yStart=m.midnight+(m.nextMidnight-m.midnight)*i/48;
      const yEnd=m.midnight+(m.nextMidnight-m.midnight)*(i+1)/48;
      const interval=(m.now-yStart)/(yEnd-yStart);
      const amount=within?(o.direction==='elapsed'?clamp(interval):clamp(1-interval)):0;
      const insideNow=m.now>=yStart&&m.now<yEnd&&m.state==='active'&&within;
      cell(x+i*w/48,y,w/48*0.8,h,amount,
        {base:within?undefined:outside,glow:0.25,now:insideNow&&o.showCurrentInterval});
    }
  }
  const showSpan=(x,y,w)=>{
    const size=8;
    const dayLabel=m.mode==='full-day'?modes[m.mode]:starts+' – '+ends;
    text(dayLabel,x,y,w,size);
  };
  function phaseCards(small){
    if(!m.phases)return;
    const panels=small?{x:12,y:o.pureDisplay?18:33,w:64,h:o.pureDisplay?54:46,dx:69,dy:o.pureDisplay?63:51}:
      {x:18,y:o.pureDisplay?24:36,w:71,h:o.pureDisplay?106:91,dx:77,dy:0};
    m.phases.forEach((phase,i)=>{
      const x=panels.x+(small?i%2:i)*panels.dx,y=panels.y+(small?Math.floor(i/2)*panels.dy:0);
      const active=phase.state==='active';
      rectangle(x,y,panels.w,panels.h,active&&o.showCurrentPhase?marker:original.divider,1,5);
      rectangle(x+0.9,y+0.9,panels.w-1.8,panels.h-1.8,'#101010',1,4);
      const ink=i===0?sleep:o.color;
      if(o.brandTiles){
        cell(x+7,y+8,panels.w-14,panels.h-(o.pureDisplay?16:22),
          o.direction==='remaining'?1-phase.fraction:phase.fraction,{color:ink,now:active&&o.showCurrentInterval,glow:0.2,kind:'vertical'});
      }else {
        const top=small?8:24;
        paintCells(phase.fraction,small?6:12,x+(small?12:8),y+top,small?39:56,small?22:44,
          small?3:4,small?2:3,'horizontal',ink,0.20,active);
      }
      if(!o.pureDisplay){
        if(!small)text(m.c.time(phase.start)+'–'+m.c.time(phase.end),x+4,y+6,panels.w-8,6.5,'center');
        text(phase.name.toUpperCase(),x+3,y+panels.h-(small?12:15),panels.w-6,small?6.8:7,'center',
          active&&o.showCurrentPhase?marker:original.secondary);
      }
    });
    if(foot){
      const active=m.phases.find(p=>p.state==='active');
      text(small&&o.showCurrentPhase&&active?active.name.toUpperCase()+' / NOW':'04 PHASES / '+duration(m.duration,false,false),14,139,W-28,8);
    }
  }

  if(head)text('DAY / '+names[o.layout],W===158?14:18,14,W-36,9);
  const layouts={
    continuum(){
      if(o.showPercentage)digits(pct.slice(0,-1),18,35,130,78,8.06,'%');
      rule(161,33,physicalPixel,101);
      matrix(177,37,142,64);
      if(o.showElapsedTime)text(elapsed+' ELAPSED',177,108,68,7);
      if(o.showRemainingTime)light(remaining+' LEFT',243,107,75,8,'right');
      if(foot){
        text('DAY '+metric,18,119,128,8);
        rule(18,132,301);
        const per=m.duration/o.resolution/minute;
        text([o.showIntervalCount?o.resolution+' INTERVALS':'',o.showIntervalDuration?
          (Number.isInteger(per)?per:per.toFixed(2))+' MIN EACH':''].filter(Boolean).join(' / '),18,139,301,7);
      }
    },
    meridian(){
      const x=o.pureDisplay?169:83,y=o.pureDisplay?79:85;
      orbit(x,y,o.pureDisplay?63:53,5);
      if(!o.pureDisplay){
        if(o.showCenterMetric&&o.showPercentage){light(pct,39,67,88,27,'center');text(metric,39,100,88,7,'center');}
        rule(158,31,physicalPixel,102);
        if(o.showElapsedTime){text('TIME ELAPSED',178,42,140,8);light(elapsed,178,53,140,24);}
        if(o.showRemainingTime){text('TIME REMAINING',178,94,140,8);light(remaining,178,106,140,24);}
      }
    },
    hourglass(){
      hourglass(o.pureDisplay?169:82,o.pureDisplay?14:34,o.pureDisplay?147:108,o.pureDisplay?128:106);
      if(!o.pureDisplay){
        rule(156,34,physicalPixel,104);
        const v=durations(m.remaining,true);
        if(o.showRemainingTime)digits(pad(o.adaptiveUnits&&v.hours===0?v.minutes:v.hours),173,37,144,73,8.06,
          o.adaptiveUnits&&v.hours===0?'M':'H');
        text('REMAINING TODAY',174,112,144,9);
        if(foot&&o.showPercentage)text(pct+' '+metric,174,136,144,8);
      }
    },
    horizon(){
      const x=23,y=o.pureDisplay?121:112,w=292,amp=o.pureDisplay?84:65;
      if(o.showArcGuide)for(let i=0;i<=24;i++){
        const u=i/24;
        const done=o.direction==='remaining'?u>=m.fraction:u<m.fraction||m.fraction===1;
        pulse(x+w*u-3.75,y-amp*Math.sin(Math.PI*u)-3.75,7.5,7.5,Number(done),o.color,0.40);
      }
      if(o.showCurrentInterval&&m.state==='active'){
        const u=o.continuousPositionMarker?m.fraction:Math.floor(m.fraction*24)/24;
        border(x+w*u-4.1,y-amp*Math.sin(Math.PI*u)-4.1,8.2,8.2,o.color.toUpperCase()===amber?original.white:amber,1);
      }
      if(!o.pureDisplay){
        if(o.showPercentage)light(pct,88,72,162,26,'center');
        if(o.showAxisLabels){
          rule(20,121,298);
          for(let i=0;i<5;i++)text(i*6===0?'00':String(i*6).padStart(2,'0'),x+i*w/4-10,127,20,7,'center');
        }
        if(foot){showSpan(18,142,210);if(o.showRemainingTime)light(remaining+' LEFT',210,140,108,8,'right');}
      }
    },
    duality(){
      const from=durations(m.elapsed),left=durations(m.remaining,true);
      rule(168,30,physicalPixel,93);
      if(o.showElapsedTime){digits(pad(o.adaptiveUnits&&from.hours===0?from.minutes:from.hours),18,36,142,73,8.47);
        text((o.adaptiveUnits&&from.hours===0?'MINUTES':'HOURS')+' ELAPSED'+(o.showMinutes&&from.hours?' / '+pad(from.minutes)+'M':''),19,111,142,8);}
      if(o.showRemainingTime){digits(pad(o.adaptiveUnits&&left.hours===0?left.minutes:left.hours),178,36,140,73,8.47,'',ice);
        text((o.adaptiveUnits&&left.hours===0?'MINUTES':'HOURS')+' LEFT'+(o.showMinutes&&left.hours?' / '+pad(left.minutes)+'M':''),181,111,140,8);}
      strip(19,132,300,8,48);
    },
    awake(){
      if(o.showPercentage)light(pct,18,37,195,36);
      text(modes[m.mode]+' '+metric,18,84,198,8);
      if(o.showRemainingTime){text(m.mode==='waking-hours'?'UNTIL BEDTIME':'WINDOW REMAINING',197,44,121,8,'right');
        light(remaining,188,60,130,25,'right',sleep);}
      fullDaySchedule(18,104,300,18);
      if(foot){text(o.timeFormat==='12h'?m.c.time(m.midnight):'00:00',18,134,65,8);text(starts,99,134,83,8);text(ends,235,134,83,8,'right');}
    },
    'grid-144'(){
      matrix(18,o.pureDisplay?15:35,302,o.pureDisplay?132:85);
      if(foot){
        if(o.showIntervalCount)text(Math.floor((o.direction==='remaining'?1-m.fraction:m.fraction)*o.resolution)+' / '+o.resolution,18,135,100,8);
        if(o.showCurrentTime)light(m.c.time(m.now),119,134,100,9,'center');
        if(o.showPercentage)light(pct,220,134,98,9,'right');
      }
    },
    pulse(){phaseCards(false);},
    percent(){
      if(o.showPercentage)digits(pct.slice(0,-1),14,35,130,73,7.26,'%');
      strip(14,114,130,10,24);
      if(foot&&o.showRemainingTime)text(remaining+' REMAINING',14,139,130,8);
    },
    'orbit-mini'(){
      orbit(79,79,o.pureDisplay?65:55,5.5);
      if(!o.pureDisplay&&o.showCenterMetric&&o.showPercentage){
        light(pct,34,60,90,28,'center');text(metric,39,95,80,8,'center');
      }
      if(foot&&o.showRemainingTime)text(remaining+' LEFT',14,139,130,8,'center');
    },
    'mosaic-mini'(){
      matrix(14,o.pureDisplay?15:34,130,o.pureDisplay?131:92);
      if(foot){
        if(o.showIntervalCount)text(Math.floor((o.direction==='remaining'?1-m.fraction:m.fraction)*o.resolution)+' / '+o.resolution,14,139,68,8);
        if(o.showPercentage)light(pct,80,137,64,10,'right');
      }
    },
    remaining(){
      const v=durations(m.remaining,true),mins=o.adaptiveUnits&&v.hours===0;
      if(o.showRemainingTime)digits(pad(mins?v.minutes:v.hours),14,35,130,72,7.26,mins?'M':'H');
      if(o.showRemainingTime&&o.showMinutes&&!mins)light(pad(v.minutes)+' MINUTES',14,111,130,10);
      if(foot){rule(14,129,130);text(m.mode==='full-day'?'UNTIL MIDNIGHT':'UNTIL '+ends,14,139,130,8);}
    },
    sand(){
      hourglass(79,o.pureDisplay?15:31,128,o.pureDisplay?128:104);
      if(foot&&o.showPercentage)light(pct+' '+metric,14,139,130,9,'center');
    },
    'awake-mini'(){
      if(o.showPercentage)light(pct,14,33,130,32);
      paintCells(m.fraction,16,14,79,132,32,8,2);
      if(foot){text(starts+' – '+ends,14,118,130,8);
        if(o.showRemainingTime)light(remaining+(m.mode==='waking-hours'?' TO BED':' LEFT'),14,136,130,9,'left',sleep);}
    },
    stack(){
      strip(o.pureDisplay?27:14,o.pureDisplay?16:35,o.pureDisplay?103:53,o.pureDisplay?126:99,24,true);
      if(!o.pureDisplay){
        if(o.showElapsedTime){text('ELAPSED',81,44,63,8);light(duration(m.elapsed,false,false),81,55,63,21);}
        if(o.showRemainingTime){text('LEFT',81,91,63,8);light(duration(m.remaining,true,false),81,102,63,21);}
        if(foot&&o.showIntervalCount)text('24 HOUR SEGMENTS',14,140,130,8);
      }
    },
    quadrant(){phaseCards(true);},
  };
  if(m.state!=='invalid'&&!m.phaseError)layouts[o.layout]();
  else if(!o.pureDisplay){
    const span=W===158?40:48;
    const x=(W-span)/2,y=47,s=span/10.92;
    icons.clock.forEach((r,i)=>Array.from(r).forEach((v,j)=>{
      if(v==='1')pulse(x+j*1.24*s,y+i*1.24*s,s,s,1,amber,0.85);
    }));
  }
  if(status){
    const separate=drawing(o,width,height,density);
    separate.label(status,14,146,W-28,7,'center',amber);
    return [...d.commands(),...separate.commands()];
  }
  return d.commands();
}
module.exports={render};
