const { renderFace } = require('../../rendering/overrides');
const {drawing} = require('../../rendering/drawing');
const {resolveGlyphs} = require('../../typography/glyphs');
const {order} = require('../../components/matrix');
const {clock} = require('../../core/calendar-clock');
const {original: originalTokens,accents} = require('./config');
const {phaseNames,countdown} = require('./model');
const {diskCells,ringPoint,ringCells,rankFill} = require('../../components/radial');

const ice='#BEDCFF', green='#74FF98', shadow='#151515', earth='#343B46', tile='#101010';
const shortPhases=['NEW','WAX C','FIRST','WAX G','FULL','WAN G','LAST','WAN C'];
const words = key => key.replace(/-/g,' ').toUpperCase();
const phaseLabels = phaseNames.map(words);
phaseLabels[2]='FIRST QUARTER';
phaseLabels[6]='LAST QUARTER';
const matrixSymbol = {'%':['11001','11010','00010','00100','01000','01011','10011'],
  '.':['0','0','0','0','0','1','1'],D:['1110','1001','1001','1001','1001','1001','1110']};

function render(o,m,width,height,density=2) {
  return renderFace('moon', o, m, width, height, density,
    () => renderDefault(o, m, width, height, density));
}

function renderDefault(o,m,width,height,density=2) {
  const original = o.theme?.tokens ?? originalTokens;
  const glyphs = resolveGlyphs(o);
  const surface = original.surface ?? tile;
  const [W]=o.referenceSize;
  const small=o.family==='small', margin=small?14:18;
  const footer=m.provider==='unavailable'?'ASTRONOMY UNAVAILABLE':
    [m.metadata.isIllustrative?'DEMO':'',m.metadata.estimated?(o.showEstimateLabel?'ESTIMATE':'EST.'):
      m.provider==='ephemeris'&&o.showProviderStatus&&!o.pureDisplay?'EPHEMERIS':''].filter(Boolean).join(' / ');
  const reserved=footer && !o.pureDisplay && (m.metadata.estimated||m.metadata.isIllustrative) ? 9 : 0;
  const d=drawing(o,width,height*(158-reserved)/158,density);
  const backdrop=drawing(o,width,height*(158-reserved)/158,density);
  const {led,rule,rectangle}=d;
  const head=o.showHeader&&!o.pureDisplay, foot=o.showFooter&&!o.pureDisplay;
  const text=(value,x,y,w,size=8,align='left',color=original.secondary)=>d.label(value,x,y,w,size,align,color);
  const hero=(value,x,y,w,size=24,align='left',color=o.color)=>text(value,x,y,w,size,align,color);
  const current=o.color.toUpperCase()===green?original.white:green;
  const title=label=>{if(head)text(label??'MOON / '+words(o.layout),margin,14,W-2*margin);};
  const fill=(x,y,w,h,color=original.inactive,alpha=1,radius=0)=>rectangle(x,y,w,h,color,alpha,radius);
  const pixel=(x,y,w,h,intensity=1,color=o.color,glow=0)=>{
    if (intensity>0)led(x,y,w,h,intensity,o.roundness*Math.min(w,h),color,o.glow*glow);
    else if(o.showInactivePixels)led(x,y,w,h,0);
  };
  const outline=(x,y,w,h,color)=>{
    fill(x,y,w,0.65,color);fill(x,y+h-0.65,w,0.65,color);fill(x,y,0.65,h,color);fill(x+w-0.65,y,0.65,h,color);
  };
  if(m.provider==='unavailable'||o.setupError){
    title();
    hero(o.setupError?'CHECK PARAMETER':'UNAVAILABLE',margin,70,W-2*margin,17,'center',original.dim);
    return d.commands();
  }
  const {phase,cycle,events}=m;
  const phaseLabel=phaseLabels[phase.index], trend=phase.waxing?'WAXING':phase.waning?'WANING':phaseLabel;
  const percent=(v,precision)=>(v*100).toFixed(precision)+'%';
  const illumination=percent(phase.illuminatedFraction,o.illuminationPrecision);
  const progress=percent(cycle.progress,o.cyclePrecision);
  const age=cycle.ageDays.toFixed(o.agePrecision);
  const length=cycle.durationDays.toFixed(o.agePrecision);
  const pad=n=>o.showLeadingZeros?String(n).padStart(2,'0'):String(n);
  function number(value,x,y,w,size,align='left',color=o.color) {
    if(o.numericStyle!=='matrix'||!value||![...value].every(c=>glyphs[c]||matrixSymbol[c])) {
      hero(value,x,y,w,size,align,color);
      return;
    }
    const rows=[...value].map(c=>matrixSymbol[c]||glyphs[c]);
    const count=rows.reduce((sum,g)=>sum+g[0].length+1,-1);
    const pitch=Math.min(w/count,size*1.16/7), s=pitch/1.24;
    let left=x+(align==='center'?(w-count*pitch)/2:align==='right'?w-count*pitch:0);
    for(const bitmap of rows){
      bitmap.forEach((row,j)=>[...row].forEach((v,i)=>pixel(left+i*pitch,y+j*pitch,s,s,+v,color,1)));
      left+=(bitmap[0].length+1)*pitch;
    }
  }
  function disk(cx,cy,extent,shadowMode=o.shadowMode,deep=false) {
    const n=o.resolution, pitch=extent/n, s=pitch/1.24;
    const mask=shadowMode==='earthshine'?earth:deep?shadow:original.inactive;
    for(const {x,y,coverage,lightFraction} of diskCells(n,phase.illuminatedFraction,phase.waxing||!phase.waning,o.rotation,o.fractionalEdges)){
      const left=cx+x*pitch-s/2, top=cy+y*pitch-s/2;
      if (shadowMode!=='hidden'&&o.showInactivePixels) {
        led(left,top,s,s,coverage,o.roundness*s,mask,0);
      } else if (o.showNewMoonOutline&&phase.index===0&&Math.hypot(x,y)>(n-2.5)/2) {
        led(left,top,s,s,coverage,o.roundness*s,original.inactive,0);
      }
      if(lightFraction)pixel(left,top,s,s,coverage*lightFraction,o.color,n>=31?0.3:0.65);
    }
  }
  function ring(cx,cy,r,count,size,mode=o.ringMode,accent=false) {
    if(mode==='hidden')return;
    const decorative=mode==='decorative';
    const color=decorative||accent?o.haloColor:o.color;
    ringCells(count,o.ringDirection).forEach((point,i)=>{
      const amount=decorative?o.haloOpacity:rankFill(cycle.progress,count,i);
      pixel(cx+r*point.x-size/2,cy+r*point.y-size/2,size,size,o.fractionalFill||decorative?amount:Math.floor(amount),color,decorative?0.9:0.4);
    });
    if(!decorative&&o.showCurrentPosition){
      const p=ringPoint(cycle.progress,o.ringDirection);
      if(o.layout==='orbit-mini')outline(cx+r*p.x-size/2,cy+r*p.y-size/2,size,size,current);
      else pixel(cx+r*p.x-size/2,cy+r*p.y-size/2,size,size,1,current,0.65);
    }
  }
  function icon(name,cx,cy,span,color=o.color,glow=0.2) {
    const index=phaseNames.indexOf(name);
    const illumination=(1-Math.cos(index*Math.PI/4))/2;
    const pitch=span/11,s=pitch/1.24;
    for(const cell of diskCells(11,illumination,index<4,0,false)){
      pixel(cx+cell.x*pitch-s/2,cy+cell.y*pitch-s/2,s,s,cell.lightFraction,color,glow);
    }
  }
  function matrix(x,y,w,h,cols,rows,fraction,traversal='horizontal',color=o.color,mark=false) {
    const dx=w/cols,dy=h/rows;
    order(cols,rows,traversal).forEach(({x:i,y:j},rank)=>{
      const left=x+i*dx,top=y+j*dy,cw=dx/1.18,ch=dy/1.16;
      const amount=rankFill(fraction,cols*rows,rank);
      const value=o.fractionalFill?amount:Math.floor(amount);
      if(value<1)pixel(left,top,cw,ch,0);
      if(value>0)pixel(left,top,cw*value,ch,1,color,0.3);
      if(mark&&o.showCurrentPosition&&rank===Math.floor(fraction*cols*rows))outline(left,top,cw,ch,current);
    });
  }
  function sequence(grid) {
    const cols=grid?4:8, width=small?32:38;
    const y0=grid?54:62, spacing=small?47:43;
    const start=(W-width*cols)/2+width/2;
    phaseNames.forEach((key,i)=>{
      const cx=start+(i%cols)*width,cy=y0+Math.floor(i/cols)*spacing,selected=i===phase.index&&o.highlightCurrentPhase;
      if(selected){backdrop.panel(cx-width/2+1,cy-25,width-2,grid?42:64,4,surface);outline(cx-width/2+1,cy-25,width-2,grid?42:64,current);}
      icon(key,cx,cy-(grid?5:0),grid?23:27);
      if(o.showPhaseLabels)text(grid?String(i+1).padStart(2,'0'):shortPhases[i],cx-width/2,cy+(grid?8:25),width,6,'center',selected?current:original.secondary);
    });
    if(foot&&o.showPhaseName)hero(phaseLabel,margin,132,W-2*margin,small?9:13,small?'center':'left');
  }
  const counter = key => countdown(events[key]?.remaining,o.adaptiveUnits);
  const counterText = time => time.text??(pad(time.value)+(time.unit==='DAYS'?'D':time.unit==='HOURS'?'H':'M')+
    (time.secondary===undefined?'':' '+pad(time.secondary)+time.secondaryUnit));
  function metric(key) {
    if(key.startsWith('next-')){
      const event=key.slice(5);
      const label=events[event]?.reached?words(event)+' REACHED':'NEXT '+words(event);
      return [m.metadata.estimated||o.gallery?label+' / EST.':label,counterText(counter(event)),accents[event]];
    }
    const metrics={
      illumination:['ILLUMINATION',illumination], 'lunar-age':['LUNAR AGE',age+'D'],
      'cycle-progress':['CYCLE',progress], 'current-phase':['PHASE',phaseLabel],
      'waxing-waning':['DIRECTION',trend], 'phase-longitude':['LONGITUDE',phase.longitudeDeg.toFixed(1)+'°'],
      distance:['DISTANCE',Number.isFinite(m.physical.distanceKm)?Math.round(m.physical.distanceKm).toLocaleString('en-US')+' KM':'UNAVAILABLE'],
      'lunation-duration':['LUNATION',length+'D'],
    };
    return metrics[key];
  }
  function eventStamp(key) {
    const event=events[key];
    if(!event)return '';
    const c=clock({timezone:o.timezone,locale:o.locale,timeFormat:o.timeFormat});
    const p=c.parts(event.timestamp);
    return String(p.day).padStart(2,'0')+'/'+String(p.month).padStart(2,'0')+' '+c.time(event.timestamp);
  }
  function lunarNote(y) {
    if(foot&&o.showPhaseName)hero(phaseLabel,14,y,130,9,'center');
  }
  function curve() {
    const x=25,y=o.pureDisplay?22:34,w=295,h=o.pureDisplay?110:77,base=y+h;
    for(let row=0;row<=4;row++)rule(x,y+row*h/4,w);
    for(let i=0;i<=(m.curve?.length-1);i+=3){
      const point=m.curve[i],lit=point.position<=cycle.progress;
      pixel(x+point.position*w-2,base-point.illumination*h-2,4,4,lit?1:0,lit?o.color:original.inactive,0.25);
    }
    if(o.showCurrentPosition){
      const px=x+cycle.progress*w,py=base-phase.illuminatedFraction*h;
      fill(px-0.4,y-4,0.8,h+8,current,0.8);
      fill(px-3.6,py-3.6,7.2,7.2,current,1,3.6);
    }
    if(foot&&o.showEventMarkers){
      const full=events['full-moon'];
      const event=full.previous>=cycle.previousNewMoonMs?full.previous:full.next;
      const position=(event-cycle.previousNewMoonMs)/(cycle.nextNewMoonMs-cycle.previousNewMoonMs);
      text('NEW',x-6,119,30,7);
      text('FULL',x+w*Math.max(0.1,Math.min(0.9,position))-18,119,36,7,'center');
      text('NEW',x+w-24,119,30,7,'right');
    }
  }
  title(o.layout==='full-moon'?(events[o.eventTarget]?.reached?words(o.eventTarget)+' REACHED':'NEXT '+words(o.eventTarget)):undefined);
  switch(o.layout){
    case 'luna':
      if(o.pureDisplay){disk(169,79,128);ring(169,79,69,60,3);break;}
      disk(79,84,115);ring(79,84,61,60,2.4);
      rule(151,32,0.5,105);
      if(o.showPhaseName)text(phaseLabel,169,38,151,9,'left',ice);
      if(o.showIllumination){number(illumination,167,58,151,37);text('ILLUMINATED',169,101,150);}
      if(foot&&o.showLunarAge)hero('AGE / '+age+'D',169,126,151,11);
      if(foot)text('LUNAR DISK',23,142,112,7,'center');
      break;
    case 'orbital':
      disk(o.pureDisplay?169:82,o.pureDisplay?79:85,o.pureDisplay?75:58);
      ring(o.pureDisplay?169:82,o.pureDisplay?79:85,o.pureDisplay?64:53,60,4);
      if(!o.pureDisplay){
        rule(153,33,0.5,104);
        if(o.showLunarAge){text('LUNAR AGE',172,40,145);number(age+'D',171,55,145,25);}
        text('CYCLE PROGRESS',172,95,145);number(progress,171,111,145,25);
      }
      break;
    case 'phases': sequence(o.phaseArrangement==='grid'); break;
    case 'terminator':
      disk(169,79,o.pureDisplay?134:120);
      if(foot){
        const annotate=phase.illuminatedFraction>0.03&&phase.illuminatedFraction<0.97;
        if(annotate){
          text('SHADOW',18,36,101);rule(18,49,80);
          for(let i=0;i<27;i++)rule(98+i,49+i*0.53,1,0.65);
          rule(251,109,69);
          for(let i=0;i<23;i++)rule(229+i,98+i*0.5,1,0.65);
        }
        if(o.showIllumination){text('ILLUMINATED',234,118,86,8,'right');hero(illumination,244,137,76,10,'right');}
        if(o.showLunarAge)text(age+'D',18,137,92);
      }
      break;
    case 'selene': {
      disk(71,82,99);
      const event=events[o.eventTarget];
      const color=accents[o.eventTarget];
      text(event?.reached?words(o.eventTarget)+' REACHED':'NEXT '+words(o.eventTarget),139,40,181,9);
      hero(counterText(counter(o.eventTarget)),138,57,182,32,'left',color);
      if(foot)text((m.metadata.estimated||o.gallery)?'ESTIMATED COUNTDOWN':eventStamp(o.eventTarget),139,100,180);
      if(event)matrix(139,119,181,13,24,1,event.progress);
      if(foot)text(words(o.eventTarget)+' CYCLE',18,141,114,7);
      break;
    }
    case 'eclipse':
      disk(169,79,111,o.shadowMode,true);ring(169,79,61,72,3.4,o.ringMode,true);
      if(!o.pureDisplay){
        if(o.showIllumination){number(illumination,18,67,79,19);text('ILLUMINATION',18,95,88);}
        if(o.showLunarAge){number(age,244,67,76,19,'right');text('LUNAR AGE / D',235,95,85,8,'right');}
      }
      break;
    case 'lunation':
      curve();
      if(foot){
        if(o.showLunarAge)text('DAY '+age,18,138,127);
        if(o.showIllumination)hero(illumination+' / '+trend,146,137,174,9,'right');
      }
      break;
    case 'observatory':
      disk(72,85,98);
      if(foot&&o.showPhaseName)text(phaseLabel,18,143,108,7,'center',ice);
      o.modules.forEach((key,i)=>{
        const x=138+(i%2)*94,y=31+Math.floor(i/2)*52;
        const [name,value,color]=metric(key);
        fill(x,y,88,45,original.divider,1,5);fill(x+0.55,y+0.55,86.9,43.9,tile,1,4.5);
        text(name,x+8,y+7,72,7);hero(value,x+8,y+19,72,17,'left',color);
      });
      break;
    case 'luna-mini':
      disk(79,o.pureDisplay?79:77,o.pureDisplay?130:103);ring(79,o.pureDisplay?79:77,o.pureDisplay?68:55,60,2.7);
      lunarNote(133);
      if(foot&&o.showIllumination)text(illumination+' ILLUMINATED',14,145,130,7,'center');
      break;
    case 'crescent':
      disk(79,79,o.pureDisplay?133:112);
      lunarNote(138);
      break;
    case 'orbit-mini':
      disk(79,79,o.pureDisplay?70:65);ring(79,79,o.pureDisplay?64:55,60,4);
      if(foot&&o.showLunarAge)text(age+' / '+length+' DAYS',14,142,130,9,'center');
      break;
    case 'phase-mini': sequence(true);break;
    case 'full-moon': {
      const time=counter(o.eventTarget),color=accents[o.eventTarget];
      icon(o.eventTarget,120,46,39,color,0.6);
      if(time.text)hero(time.text,14,55,130,24);
      else {
        number(pad(time.value),14,48,93,41);
        text(time.unit,14,96,130,9);
        if(time.secondary!==undefined)hero(pad(time.secondary)+time.secondaryUnit,14,111,115,19);
      }
      if(foot)text((m.metadata.estimated||o.gallery)?'EST. COUNTDOWN':eventStamp(o.eventTarget),14,140,130,8,'right',color);
      break;
    }
    case 'lunar-age':
      if(o.showLunarAge){number(age,14,43,130,39);text('DAYS SINCE NEW MOON',14,86,130,8);}
      matrix(14,108,132,22,15,2,cycle.progress,'horizontal',o.color,true);
      if(foot)text('CYCLE / '+progress,14,142,130);
      break;
    case 'halo':
      disk(79,79,108,o.shadowMode,true);ring(79,79,65,72,3.4);
      lunarNote(145);
      break;
    case 'monolith':
      matrix(14,o.pureDisplay?15:31,132,o.pureDisplay?131:101,10,10,phase.illuminatedFraction,o.fillDirection);
      if(foot&&o.showIllumination){text('ILLUMINATION',14,140,91);hero(illumination,100,137,44,12,'right');}
      break;
  }
  if(footer || o.showBranding){
    const status=drawing(o,width,height,density);
    if(footer && (!o.pureDisplay || m.metadata.estimated || m.metadata.isIllustrative)){
      // Artwork uses the margin for source status, leaving the central geometry unchanged.
      const noteWidth=m.provider==='ephemeris'?W/2-margin:W-2*margin;
      if(m.provider!=='ephemeris'||(head&&o.layout!=='full-moon')) {
        status.label(footer,m.provider==='ephemeris'?W/2:margin,m.provider==='ephemeris'?14:148,
          noteWidth,6,m.provider==='ephemeris'?'right':'center',original.secondary);
      }
    }
    if(o.showBranding)status.label('tilo.',margin,148,32,6,'left',original.secondary);
    return [...backdrop.commands(),...d.commands(),...status.commands()];
  }
  return [...backdrop.commands(),...d.commands()];
}
module.exports = {render};
