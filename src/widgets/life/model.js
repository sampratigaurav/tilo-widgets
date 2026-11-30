const {clamp}=require('../../core/units');
const {DAY,HOUR,civilMs,civilParts,parseCivil,dayIndex,isoDate,deviceZone,timezone,zoneClock}=require('../../core/civil-time');
const icons=require('./icons');

const idPattern=/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const validId=value=>typeof value==='string'&&idPattern.test(value);
const text=(value,max=100)=>typeof value==='string'?value.trim().slice(0,max):'';
const pick=(value,items,fallback)=>items.includes(value)?value:fallback;
function dateIndex(value){
  const date=typeof value==='string'&&value.length===10?parseCivil(value):null;
  return date===null?null:dayIndex(date);
}
const isoDay=value=>Number.isFinite(value)?isoDate(value*DAY):null;
const horizonRange=value=>Number.isInteger(value)&&value>=1&&value<=150;
const iconKeys=Object.keys(icons);

function validateProfile(input,zone=deviceZone()){
  const birth=input?.birth||{},vis=input?.visualization||{},a=input?.anniversaries||{};
  if(!validId(input?.id)||dateIndex(birth.date)===null)throw Error('Enter a valid birth date (YYYY-MM-DD).');
  const zoneName=timezone(!birth.timezone||birth.timezone==='device-at-creation'?zone:birth.timezone);
  if(!zoneName)throw Error('Enter a valid IANA profile timezone.');
  if(vis.horizonYears!=null&&!horizonRange(vis.horizonYears))throw Error('Choose no horizon or a whole number from 1 to 150.');
  const milestones=input.milestones??[];
  if(!Array.isArray(milestones)||milestones.length>300)throw Error('Invalid milestone list.');
  const normalMilestones=milestones.map(row=>{
    if(!validId(row?.id)||!text(row.title)||dateIndex(row.date)===null)throw Error('Each milestone needs an ID, title and valid date.');
    return {id:row.id,title:text(row.title),date:row.date,icon:pick(row.icon,iconKeys,'memory'),
      color:typeof row.color==='string'&&/^#[a-f0-9]{6}$/i.test(row.color)?row.color:null,visible:row.visible!==false,
      achievement:pick(row.achievement,['unspecified','achieved','not-achieved'],'unspecified')};
  });
  if(new Set(normalMilestones.map(m=>m.id)).size!==normalMilestones.length)throw Error('Duplicate milestone ID.');
  return {schemaVersion:1,id:input.id,birth:{date:birth.date,time:null,timezone:zoneName},
    visualization:{horizonYears:vis.horizonYears??null,centuryConfirmed:vis.centuryConfirmed===true,
      philosophy:pick(vis.philosophy,['presence','perspective','reflection'],'presence'),
      weekMode:pick(vis.weekMode,['birthday-year','continuous'],'birthday-year')},
    anniversaries:{leapDayPolicy:pick(a.leapDayPolicy,['february-28','march-1'],'february-28'),missingMonthDay:'last-valid-day'},
    personalMessage:text(input.personalMessage,160)||null,
    showPersonalMessage:input.showPersonalMessage===true,
    milestones:normalMilestones};
}
function anniversary(birth,year,policy){
  if(year<1||year>9999)return null;
  const {month,day}=birth;
  if(month===2&&day===29&&civilParts(civilMs(year,2,29)).month!==2){
    return dayIndex(policy==='march-1'?civilMs(year,3,1):civilMs(year,2,28));
  }
  return dayIndex(civilMs(year,month,day));
}
function monthBoundary(birth,index,policy){
  const offset=birth.month-1+index,year=birth.year+Math.floor(offset/12),month=offset%12+1;
  if(index%12===0)return anniversary(birth,year,policy);
  if(year>9999)return null;
  const limit=civilParts(civilMs(year,month+1,0)).day;
  return dayIndex(civilMs(year,month,Math.min(birth.day,limit)));
}
function weekRow(birth,year,policy){
  const start=anniversary(birth,birth.year+year,policy),end=anniversary(birth,birth.year+year+1,policy);
  if(start===null||end===null)return [];
  return Array.from({length:Math.ceil((end-start)/7)},(_,i)=>({start:start+7*i,end:Math.min(end,start+7*(i+1))}));
}
function horizonFor(state,years){
  if(!horizonRange(years))return null;
  const end=anniversary(state.birth,state.birth.year+years,state.policy);
  if(end===null)return null;
  const days=end-state.birthDay;
  return {years,end,date:isoDay(end),days,progress:clamp(state.civilDays/days)};
}
function normalize(profile,now){
  if(!profile)return {status:'setup'};
  if(!Number.isFinite(now))return {status:'invalid'};
  const clock=zoneClock(profile.birth.timezone);
  const today=dayIndex(clock.stamp(now));
  const birthDay=dateIndex(profile.birth.date);
  if(birthDay===null||birthDay>today)return {status:'invalid'};
  const birth=civilParts(birthDay*DAY),current=civilParts(today*DAY);
  const policy=profile.anniversaries.leapDayPolicy;
  const candidate=anniversary(birth,current.year,policy);
  const completedAge=current.year-birth.year-Number(today<candidate);
  const previousBirthday=anniversary(birth,birth.year+completedAge,policy);
  const nextBirthday=anniversary(birth,birth.year+completedAge+1,policy);
  let completedMonths=(current.year-birth.year)*12+current.month-birth.month;
  while(completedMonths>0&&monthBoundary(birth,completedMonths,policy)>today)completedMonths--;
  const civilDays=today-birthDay;
  const nextMidnight=clock.resolve((today+1)*DAY);
  const milestones=profile.milestones.filter(m=>m.visible).map(item=>{
    const date=dateIndex(item.date);
    return {...item,day:date,phase:date<today?'memory':date===today?'present':'future'};
  }).sort((a,b)=>a.day-b.day||(a.id>b.id?1:a.id<b.id?-1:0));
  const state={status:'ready',profile,today,observationDate:isoDay(today),birth,birthDay,policy,completedAge,chapter:completedAge+1,
    completedMonths,civilDays,continuousWeeks:Math.floor(civilDays/7),extraDays:civilDays%7,
    birthdayToday:today===previousBirthday,nextBirthday:isoDay(nextBirthday),
    previousBirthdayDay:previousBirthday,nextBirthdayDay:nextBirthday,
    daysUntilNextBirthday:nextBirthday===null?null:nextBirthday-today,
    birthdayCycleProgress:nextBirthday===null?null:(today-previousBirthday)/(nextBirthday-previousBirthday),
    milestones,nextMidnight};
  const horizon=horizonFor(state,profile.visualization.horizonYears);
  return {...state,horizon,horizonYears:horizon?.years??null,horizonDate:horizon?.date??null,
    horizonDays:horizon?.days??null,horizonProgress:horizon?.progress??null};
}
function intervalState({start,end},today){
  return end<=today?'complete':start<=today?'current':'future';
}
function groupMilestones(milestones,locate){
  const groups=new Map();
  for(const milestone of milestones){
    const index=locate(milestone.day);
    if(index===null||index<0)continue;
    if(!groups.has(index))groups.set(index,[]);
    groups.get(index).push(milestone);
  }
  return groups;
}
function intervalIndex(intervals,day){
  let lo=0,hi=intervals.length-1;
  while(lo<=hi){
    const i=(lo+hi)>>1,{start,end}=intervals[i];
    if(day<start)hi=i-1;
    else if(day>=end)lo=i+1;
    else return i;
  }
  return -1;
}
function timelineRows(m,limit,includeBirth){
  const past=m.milestones.filter(item=>item.day<m.today);
  const future=m.milestones.filter(item=>item.day>=m.today);
  const reserve=includeBirth&&m.birthDay<m.today?1:0;
  const slots=limit-1-reserve;
  let keepPast=Math.min(past.length,Math.ceil(slots/2));
  const keepFuture=Math.min(future.length,slots-keepPast);
  keepPast=Math.min(past.length,slots-keepFuture);
  return [
    ...(reserve?[{id:'birth',title:'First day',day:m.birthDay,phase:'birth'}]:[]),
    ...(keepPast?past.slice(-keepPast):[]),
    {id:'today',title:'Today',day:m.today,phase:'present'},
    ...future.slice(0,keepFuture),
  ];
}
function refreshDate(now,state){
  const times=[now+HOUR,state.nextMidnight];
  if(state.status==='ready'){
    const clock=zoneClock(state.profile.birth.timezone);
    if(state.nextBirthdayDay!==null)times.push(clock.resolve(state.nextBirthdayDay*DAY));
    const next=state.milestones.find(m=>m.day>state.today);
    if(next)times.push(clock.resolve(next.day*DAY));
  }
  return new Date(Math.min(...times.filter(t=>Number.isFinite(t)&&t>now)));
}
module.exports={validateProfile,validId,dateIndex,isoDay,horizonRange,anniversary,monthBoundary,weekRow,horizonFor,normalize,
  intervalState,groupMilestones,intervalIndex,timelineRows,refreshDate};
