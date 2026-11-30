const {DAY,HOUR,MINUTE}=require('./time');
const {validateLibrary}=require('./store');
const NOW=Date.parse('2026-11-29T15:36:00Z');
const TARGET=Date.parse('2027-01-11T00:00:00Z');
const iso=ms=>new Date(ms).toISOString();

function sample(layout,settings={}){
  const start=TARGET-100*DAY;
  const length=(settings.journeyDays??100)*DAY;
  const now=settings.elapsed===undefined?NOW:TARGET-(1-settings.elapsed/100)*length;
  const event=(id,title,days,category='general',icon='calendar',extra={})=>({
    id,title,category,icon,time:{timezone:'UTC',target:iso(TARGET+(days-42)*DAY),start:iso(start+(days-42)*DAY)},...extra,
  });
  const events=[
    event('launch-day',settings.title?.trim()||'Launch Day',42,'launch',settings.icon??'launch',{
      appearance:{palette:'white'},time:{timezone:'UTC',target:iso(TARGET),start:iso(TARGET-length)},milestones:[
        {title:'Planning',state:'completed'},{title:'Development',state:'active'},{title:'Release',state:'pending'}],
    }),
    event('birthday','Birthday',16,'birthday','birthday'),
    event('vacation','Vacation',68,'travel','travel'),
    event('graduation','Graduation',120,'graduation','graduation',{appearance:{palette:'amber'},
      time:{timezone:'UTC',target:iso(TARGET+78*DAY),start:iso(TARGET-82*DAY)}}),
    event('our-first-day','Our First Day',-128,'anniversary','heart',{mode:'count-up',appearance:{palette:'lavender'},
      time:{timezone:'UTC',target:iso(now-128*DAY)}}),
    event('project-started','Project Started',-57,'general','flag',{mode:'count-up',time:{timezone:'UTC',target:iso(now-57*DAY)}}),
    event('exam','Exam',2,'exam','exam',{mode:'deadline',time:{timezone:'UTC',target:iso(now+2*DAY+6*HOUR+15*MINUTE)}}),
  ];
  if(layout==='calendar'){
    events[0].time={kind:'calendar-date',timezone:'UTC',calendarTarget:'2027-01-10',calendarStart:'2026-10-03'};
  }
  const id=layout==='deadline'?'exam':['since','since-mini'].includes(layout)?'our-first-day':'launch-day';
  const library=validateLibrary({schemaVersion:1,events,groups:[
    {id:'personal',eventIds:['launch-day','birthday','vacation','graduation','our-first-day','project-started']},
    {id:'dashboard',eventIds:['launch-day','birthday','vacation','graduation'],sortMode:'manual'},
  ],preferences:{}},'UTC');
  return {library,now,parameter:{eventId:id,...(['since','since-mini'].includes(layout)?{palette:'white'}:{}),groupId:layout==='command-center'?'dashboard':'personal'}};
}
module.exports={sample};
