const { day,minute } = require('./engine');
const { normalizeEvents } = require('./provider');
function demo(now,c,o,dense=1){
  const today=c.civil(c.parts(now));
  const start=today-(c.parts(now).day-1)*day;
  const make=(date,id,a,b,title,allDay=false,free=false)=>{
    return {identifier:id,startDate:new Date(c.instant(date+a*minute)),endDate:new Date(c.instant(date+b*minute)),title,
      isAllDay:allDay,availability:free?'free':'busy',calendar:{identifier:'demo',color:{hex:'#C7B5FF'}}};
  };
  const raw=[
    make(today,'review',540,600,'Design review'),make(today,'meeting',690,735,'Project meeting'),
    make(today,'study',900,990,'Study session'),make(today,'dinner',1140,1200,'Dinner'),
    make(today+day,'tomorrow',600,660,'Project planning'),
  ];
  for(let i=0;i<29;i++){
    const date=start+i*day;
    if(date===today||date===today+day||i%3===1)continue;
    for(let j=0;j<(i%4===0?3:1)*dense;j++){
      raw.push(make(date,'demo-'+i+'-'+j,540+j*142,585+j*163,['Build notes','Reading','Review'][j%3]));
    }
  }
  const privacy={...o,selectionMode:'all'};
  return {status:'available',events:normalizeEvents(raw,start-8*day,start+40*day,privacy).events,demo:true};
}
module.exports={ demo };
