const { minute, day } = require('./units');
const dateCode = (year, month, d) => +new Date(Date.UTC(year, month - 1, d));

function clock(options, systemLocale) {
  const language=(options.locale==='system'?systemLocale:options.locale)?.replace(/_/g,'-');
  let timeZone;
  let locale;
  try { locale=new Intl.DateTimeFormat(language).resolvedOptions().locale; } catch { locale='en'; }
  try { timeZone=new Intl.DateTimeFormat('en',{timeZone:options.timezone==='device'?undefined:options.timezone}).resolvedOptions().timeZone; }
  catch { timeZone=new Intl.DateTimeFormat().resolvedOptions().timeZone; }
  const fallback=options.timezone!=='device' && (()=>{try { new Intl.DateTimeFormat('en',{timeZone:options.timezone}); return false; } catch { return true; }})();
  const fields=new Intl.DateTimeFormat('en-GB',{timeZone,calendar:'gregory',numberingSystem:'latn',
    year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
  const local=new Intl.DateTimeFormat(locale,{timeZone,calendar:'gregory',hour:'2-digit',minute:'2-digit',
    hourCycle:options.timeFormat==='12h'?'h12':'h23'});
  const fmt=(pattern,instant,zone=timeZone)=>new Intl.DateTimeFormat(locale,{timeZone:zone,calendar:'gregory',...pattern}).format(instant);
  function parts(instant) {
    const o=Object.fromEntries(fields.formatToParts(instant).map(entry=>[entry.type,entry.value]));
    return {year:+o.year,month:+o.month,day:+o.day,hour:+o.hour%24,minute:+o.minute,second:+o.second};
  }
  const civil=(p)=>dateCode(p.year,p.month,p.day);
  function stamp(instant) {
    const p=parts(instant);
    return civil(p)+(p.hour*60+p.minute)*minute+p.second*1000;
  }
  const offset=(instant)=>stamp(instant)-Math.floor(instant/1000)*1000;
  function instant(civilTime) {
    const offsets=[...new Set([-2,-1,0,1,2].map(index=>offset(civilTime+index*day)))];
    const candidates=offsets.map(value=>civilTime-value).sort((a,b)=>a-b);
    const exact=candidates.find(value=>stamp(value)===civilTime);
    if(exact!==undefined)return exact;
    // For a skipped local time, move forward by the DST gap.
    return candidates.filter(value=>stamp(value)>civilTime).sort((a,b)=>stamp(a)-stamp(b))[0] ?? candidates.at(-1);
  }
  function gridRange(civilDay,startHour,endHour,interval) {
    const left=civilDay+startHour*60*minute;
    const right=civilDay+endHour*60*minute;
    const lo=instant(left), hi=instant(right);
    if(hi<=lo)return {lo,hi,slots:[]};
    const slots=Array.from({length:Math.round((right-left)/(interval*minute))},(_,i)=>({
      label:new Intl.DateTimeFormat(locale,{timeZone:'UTC',hour:'2-digit',minute:'2-digit',
        hourCycle:options.timeFormat==='12h'?'h12':'h23'}).format(left+i*interval*minute),
      spans:[], minutes:0,
    }));
    // Partition elapsed time at offset transitions, then intersect each wall-clock bucket.
    let segmentStart=lo;
    let active=offset(lo);
    function catchSpans(from,to,z){
      for(const [i,bucket] of slots.entries()){
        const start=Math.max(from,left+i*interval*minute-z);
        const end=Math.min(to,left+(i+1)*interval*minute-z);
        if(end>start){bucket.minutes+=(end-start)/minute;bucket.spans.push({start,end});}
      }
    }
    for(let probe=Math.min(hi,lo+60*minute);probe<=hi;probe=Math.min(hi,probe+60*minute)){
      const next=offset(probe);
      if(next!==active){
        let loEdge=Math.floor((probe-60*minute)/1000);
        let hiEdge=Math.ceil(probe/1000);
        loEdge=Math.max(loEdge,Math.floor(segmentStart/1000));
        while(hiEdge-loEdge>1){
          const middle=Math.floor((hiEdge+loEdge)/2);
          if(offset(middle*1000)===active)loEdge=middle;
          else hiEdge=middle;
        }
        const boundary=hiEdge*1000;
        catchSpans(segmentStart,boundary,active);
        segmentStart=boundary;
        active=next;
      }
      if(probe===hi)break;
    }
    catchSpans(segmentStart,hi,active);
    return {lo,hi,slots};
  }
  return {timeZone,locale,fallback,parts,civil,stamp,instant,gridRange,
    time:value=>local.format(value),fmt, civilLabel:(value,pattern)=>fmt(pattern,value,'UTC')};
}

module.exports = { clock, dateCode };
