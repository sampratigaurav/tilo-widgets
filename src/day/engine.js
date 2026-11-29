const {clock,day,minute,clamp}=require('../calendar/engine');

function parseClock(value){
  if(typeof value!=='string'||!/^\d{2}:\d{2}$/.test(value))return null;
  const [h,m]=value.split(':').map(Number);
  return h<=24 && m<60 && (h!==24||m===0) ? h*60+m : null;
}
function progressAt(now,start,end){
  const duration=end-start;
  if(!Number.isFinite(duration)||duration<=0)return null;
  const elapsed=Math.max(0,Math.min(duration,now-start));
  return {start,end,duration,elapsed,remaining:duration-elapsed,fraction:elapsed/duration,
    state:now<start?'before':now>=end?'complete':'active'};
}
function resolve(now,c,o){
  const today=c.civil(c.parts(now));
  const midnight=c.instant(today),nextMidnight=c.instant(today+day);
  const pairs={'full-day':['00:00','24:00'],'waking-hours':[o.wakeTime,o.bedTime],
    'working-hours':[o.workStart,o.workEnd],custom:[o.customStart,o.customEnd]};
  const [startText,endText]=pairs[o.mode];
  const a=parseClock(startText),b=parseClock(endText);
  const invalid={state:'invalid',startText,endText,today,midnight,nextMidnight,fraction:0,
    elapsed:0,remaining:0,duration:0,nextStart:null};
  if(a===null||b===null||a===1440||a===b)return invalid;
  const overnight=b<a;
  const make=(offset)=>[c.instant(today+offset*day+a*minute),c.instant(today+(offset+(overnight?1:0))*day+b*minute)];
  const current=make(0);
  const prior=make(-1);
  let bounds=current;
  if(overnight&&now<current[0]&&(now<prior[1]||o.overnightGapState==='complete'))bounds=prior;
  const result=progressAt(now,...bounds);
  if(!result)return invalid;
  const nextStart=now<current[0]?current[0]:make(1)[0];
  return {...result,startText,endText,today,midnight,nextMidnight,nextStart,overnight};
}
function percentage(p,precision){
  const x=clamp(p);
  if(precision===1)return (x===1?100:Math.min(99.9,x*100)).toFixed(1);
  return String(Math.floor(x*100));
}
function durations(value,remaining=false){
  const total=Math.max(0,remaining?Math.ceil(value/minute):Math.floor(value/minute));
  return {hours:Math.floor(total/60),minutes:total%60,total};
}
function cells(progress,count,direction='elapsed'){
  const p=clamp(progress);
  const amount=(direction==='remaining'?1-p:p)*count;
  const current=p<1?Math.floor(p*count):-1;
  return Array.from({length:count},(_,i)=>({index:i,
    fill:direction==='remaining'?clamp(amount-(count-1-i)):clamp(amount-i),current:i===current}));
}
function dimensions(count,family){
  const sizes=family==='small'?{16:[8,2],24:[8,3],48:[8,6],96:[12,8],144:[12,12]}:
    {24:[8,3],48:[12,4],96:[16,6],144:[24,6],288:[36,8],1440:[60,24]};
  return sizes[count]||[16,6];
}
function order(cols,rows,pattern){
  const all=Array.from({length:cols*rows},(_,i)=>({x:i%cols,y:Math.floor(i/cols)}));
  if(pattern==='vertical')return all.sort((a,b)=>a.x-b.x||a.y-b.y);
  if(pattern==='reverse')return all.reverse();
  if(pattern==='serpentine')return all.sort((a,b)=>a.y-b.y||(a.y%2?b.x-a.x:a.x-b.x));
  if(pattern==='center-out'){
    const centerX=(cols-1)/2,centerY=(rows-1)/2;
    const distance=cell=>(cell.x-centerX)**2+(cell.y-centerY)**2;
    return all.sort((a,b)=>distance(a)-distance(b)||a.y-b.y||a.x-b.x);
  }
  if(pattern!=='spiral')return all;
  const result=[];
  let left=0,right=cols-1,top=0,bottom=rows-1;
  while(left<=right&&top<=bottom){
    for(let x=left;x<=right;x++)result.push({x,y:top});
    top++;
    for(let y=top;y<=bottom;y++)result.push({x:right,y});
    right--;
    if(top<=bottom){for(let x=right;x>=left;x--)result.push({x,y:bottom});bottom--;}
    if(left<=right){for(let y=bottom;y>=top;y--)result.push({x:left,y});left++;}
  }
  return result;
}
function sand(fraction){
  const make=(rows,amount)=>{
    const values=[];
    for(let row=rows.length-1;row>=0;row--){
      const count=rows[row],mid=(count-1)/2;
      const cols=Array.from({length:count},(_,i)=>i).sort((a,b)=>Math.abs(a-mid)-Math.abs(b-mid)||a-b);
      for(const col of cols)values.push({row,col,count,fill:clamp(amount-values.length)});
    }
    return values;
  };
  const p=clamp(fraction);
  return {upper:make([11,9,7,5,3],35*(1-p)),lower:make([3,5,7,9,11],35*p),neck:p>0&&p<1};
}
const names=['NIGHT','MORNING','AFTERNOON','EVENING'];
function phasesFor(now,c,o,window){
  if(window.state==='invalid')return null;
  let entries;
  if(Array.isArray(o.phases)){
    if(o.phases.length!==4)return null;
    const raw=o.phases.map((phase,i)=>({start:parseClock(phase?.start),end:parseClock(phase?.end),
      name:typeof phase?.name==='string'?phase.name.trim().slice(0,22)||names[i]:names[i]}));
    if(raw.some(x=>x.start===null||x.end===null||x.start===1440||x.start===x.end))return null;
    // Unroll midnight crossings and require exact coverage of the chosen wall-clock window.
    const start=parseClock(window.startText),stop=parseClock(window.endText);
    const spanEnd=stop<start?stop+1440:stop;
    const date=c.civil(c.parts(window.start));
    let cursor=start;
    entries=raw.map(x=>{
      const a=x.start<start?x.start+1440:x.start;
      const b=x.end<=a?x.end+1440:x.end;
      const valid=a===cursor&&b<=spanEnd;
      cursor=b;
      return {...x,start:c.instant(date+a*minute),end:c.instant(date+b*minute),valid};
    });
    if(cursor!==spanEnd||entries.some(x=>!x.valid))return null;
  }else if(o.mode==='full-day'||!o.useEqualCustomWindowPhases){
    const start=o.mode==='full-day'?window.today:c.civil(c.parts(window.start));
    entries=names.map((name,i)=>({name,start:c.instant(start+i*6*60*minute),end:c.instant(start+(i+1)*6*60*minute)}));
    if(o.mode!=='full-day'){
      entries=entries.map(x=>({...x,start:Math.max(x.start,window.start),end:Math.min(x.end,window.end)}));
      if(entries.some(x=>x.end<=x.start)||entries[0].start!==window.start||entries.at(-1).end!==window.end)return null;
    }
  }else entries=names.map((name,i)=>({name:'PHASE '+(i+1),start:window.start+i*window.duration/4,end:window.start+(i+1)*window.duration/4}));
  if(entries.some(x=>x.end<=x.start))return null;
  return entries.map(entry=>({...entry,...progressAt(now,entry.start,entry.end)}));
}
function nextCell(now,start,end,count){
  if(!Number.isInteger(count)||count<1||end<=start||now>=end)return null;
  if(now<start)return start;
  return Math.max(now+1,Math.ceil(start+(Math.floor((now-start)*count/(end-start))+1)*(end-start)/count));
}
function refresh(now,m,o){
  const times=[m.nextMidnight,m.start,m.end,m.nextStart,...(m.phases||[]).flatMap(x=>[x.start,x.end])];
  const discrete=o.pureDisplay&&!o.fractionalFill&&['grid-144','mosaic-mini','meridian','orbit-mini','stack','pulse','quadrant'].includes(o.layout);
  if(!discrete)times.push((Math.floor(now/minute)+1)*minute);
  let n=o.resolution||(['meridian','orbit-mini','duality','awake'].includes(o.layout)?48:24);
  if(['pulse','quadrant'].includes(o.layout)){
    n=o.layout==='pulse'?12:6;
    for(const phase of m.phases||[])times.push(nextCell(now,phase.start,phase.end,n));
  }else times.push(nextCell(now,m.start,m.end,n));
  return new Date(Math.min(...times.filter(ms=>Number.isFinite(ms)&&ms>now)));
}
function dayModel(now,o){
  const c=clock(o);
  const window=resolve(now,c,o);
  const phases=['pulse','quadrant'].includes(o.layout)?phasesFor(now,c,o,window):[];
  const m={...window,now,c,mode:o.mode,phases,phaseError:phases===null};
  return {...m,refresh:refresh(now,m,o)};
}
module.exports={parseClock,progressAt,resolve,percentage,durations,cells,dimensions,order,sand,phasesFor,nextCell,refresh,dayModel};
