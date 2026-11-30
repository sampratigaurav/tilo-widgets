const {themeInput,storedAppearance}=require('../../themes/resolver');
const {validateEvent,validId}=require('./model');
const {validateLibrary}=require('./store');
const {parse}=require('./config');

async function choose(title,message,labels){
  const a=new Alert();
  a.title=title;a.message=message;
  labels.forEach(label=>a.addAction(label));
  a.addCancelAction('Back');
  return a.presentSheet();
}
async function fields(title,message,inputs){
  const a=new Alert();
  a.title=title;a.message=message;
  inputs.forEach(([label,value])=>a.addTextField(label,value??''));
  a.addAction('Save');a.addCancelAction('Cancel');
  if(await a.presentAlert()!==0)return null;
  return inputs.map((_,i)=>a.textFieldValue(i).trim());
}
async function info(title,message){
  const a=new Alert();
  a.title=title;a.message=message;a.addAction('OK');
  await a.presentAlert();
}
function replace(items,id,item){
  const index=items.findIndex(x=>x.id===id);
  if(index<0)items.push(item);
  else items[index]=item;
}
function clipboardJSON(){
  const data=Pasteboard.pasteString();
  if(!data)throw Error('Copy JSON before importing.');
  try{return JSON.parse(data);}catch{throw Error('Clipboard does not contain valid JSON.');}
}
async function editEvent(library,zone){
  const existing=library.events.slice(0,20);
  const choice=await choose('Countdown events','Create or edit an event. Event details are stored on this iPhone.',[
    'Create event',...existing.map(e=>e.title+(e.completion.archived?' (archived)':''))]);
  if(choice<0)return false;
  const old=existing[choice-1];
  if(old){
    const action=await choose(old.title,'Changes apply to all widgets that reference this event.',[
      'Edit details',old.completion.archived?'Restore':'Archive','Use as default','Copy event ID','Advanced timing','Event appearance']);
    if(action<0)return false;
    if(action===1){old.completion.archived=!old.completion.archived;return true;}
    if(action===2){if(old.completion.archived)throw Error('Restore this event before setting it as default.');
      library.preferences.selectedEventId=old.id;return true;}
    if(action===3){Pasteboard.copyString(old.id);return false;}
    if(action>=4){
      const saved=action===4?await advancedTime(old,zone):await eventAppearance(old,zone);
      if(!saved)return false;
      replace(library.events,old.id,saved);
      return true;
    }
  }
  const t=old?.time||{},r=old?.recurrence||{},c=old?.completion||{};
  const picked=await fields(old?'Edit event':'New event',
    'Enter YYYY-MM-DD for an all-day event, or YYYY-MM-DDTHH:MM for local time. You can also enter an ISO timestamp with an offset.',
    [['Title',old?.title],['Target',t.calendarTarget??t.target],['Start (optional)',t.calendarStart??t.start],['IANA timezone',t.timezone??zone]]);
  if(!picked)return false;
  const [title,target,start,timezone]=picked;
  const modes=['countdown','count-up','journey','recurring','deadline'];
  const recurrence=['none','weekly','monthly','annual','custom-interval'];
  const behaviors=['show-completed','count-up','repeat','archive'];
  const policy=await fields('Event behavior',
    'Modes: countdown, count-up, journey, recurring, deadline. Repeat: none, weekly, monthly, annual, custom-interval. Completion: show-completed, count-up, repeat, archive.',
    [['Mode',old?.mode??'countdown'],['Recurrence',r.type??'none'],['Repeat every',String(r.interval??1)],
      ['Completion',c.behavior??'show-completed'],['Category',old?.category??'general'],['Icon',old?.icon??'calendar']]);
  if(!policy)return false;
  const [mode,type,intervalString,behavior,category,icon]=policy;
  const interval=Number(intervalString);
  if(!modes.includes(mode)||!recurrence.includes(type)||!behaviors.includes(behavior)||!Number.isInteger(interval)||interval<1||interval>36500){
    throw Error('Check mode, recurrence, interval and completion.');
  }
  const allDay=/^\d{4}-\d{2}-\d{2}$/.test(target);
  const id=old?.id??(title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40)||'event')+'-'+Date.now().toString(36);
  const event=validateEvent({...old,id,title,category,icon,mode,time:{...t,kind:allDay?'calendar-date':'exact-duration',timezone,
    target:allDay?null:target,start:allDay?null:start||null,calendarTarget:allDay?target:null,calendarStart:allDay?start||null:null},
    recurrence:{...r,type,interval},completion:{...c,behavior}},zone);
  replace(library.events,id,event);
  if(!library.preferences.selectedEventId)library.preferences.selectedEventId=id;
  return true;
}
async function advancedTime(event,zone){
  const r=event.recurrence,t=event.time,c=event.completion;
  const values=await fields('Advanced timing','Month: last-valid-day or skip. Leap: february-28, march-1 or leap-years-only. Gap: shift-forward or reject. Fold: earlier or later. Start: explicit or previous-occurrence.',
    [['Month policy',r.missingMonthDay],['Leap day policy',r.leapDayPolicy],['DST gap policy',r.nonexistentTime],
      ['DST fold policy',r.ambiguousTime],['Journey start policy',r.journeyStartPolicy],
      ['Timezone behavior: fixed or device',t.followDeviceTimezone?'device':'fixed'],['Reached seconds',String(c.reachedWindowSeconds)]]);
  if(!values)return null;
  const [missingMonthDay,leapDayPolicy,nonexistentTime,ambiguousTime,journeyStartPolicy,zoneMode,seconds]=values;
  const valid=[['last-valid-day','skip'],['february-28','march-1','leap-years-only'],['shift-forward','reject'],['earlier','later'],
    ['explicit','previous-occurrence'],['fixed','device']].every((choices,i)=>choices.includes(values[i]));
  const reachedWindowSeconds=Number(seconds);
  if(!valid||!Number.isInteger(reachedWindowSeconds)||reachedWindowSeconds<1||reachedWindowSeconds>86400){
    throw Error('Check timing policies and reached window.');
  }
  return validateEvent({...event,time:{...t,followDeviceTimezone:zoneMode==='device'},
    recurrence:{...r,missingMonthDay,leapDayPolicy,nonexistentTime,ambiguousTime,journeyStartPolicy},
    completion:{...c,reachedWindowSeconds}},zone);
}
async function eventAppearance(event,zone){
  const {appearance:a,urgency:u}=event;
  const values=await fields('Event appearance and urgency','Palette: white, lavender, ice-blue, phosphor, amber or crimson. Leave blank for the widget default. Urgency: default, enabled or disabled.',
    [['Palette',a.palette],['Icon color #RRGGBB',a.iconColor],['Urgency',u.enabled===null?'default':u.enabled?'enabled':'disabled'],
      ['Approaching hours',String(u.approachingHours)],['Critical hours',String(u.criticalHours)]]);
  if(!values)return null;
  const [palette,iconColor,choice,approaching,critical]=values;
  const approachingHours=Number(approaching),criticalHours=Number(critical);
  if(palette&&!['white','lavender','ice-blue','phosphor','amber','crimson'].includes(palette)||
    iconColor&&!/^#[a-f0-9]{6}$/i.test(iconColor)||!['default','enabled','disabled'].includes(choice)||
    ![approachingHours,criticalHours].every(x=>Number.isInteger(x)&&x>=1&&x<=8760)){
    throw Error('Check appearance and urgency settings.');
  }
  return validateEvent({...event,appearance:{palette,iconColor},urgency:{enabled:choice==='default'?null:choice==='enabled',
    approachingHours,criticalHours}},zone);
}
async function editGroup(library){
  const existing=library.groups.slice(0,20);
  const choice=await choose('Countdown groups','Groups let dashboard widgets share the same event list.',[
    'Create group',...existing.map(g=>g.title)]);
  if(choice<0)return false;
  const old=existing[choice-1];
  const result=await fields('Group settings','Enter comma-separated event IDs. Use manual or upcoming-first for order.',
    [['Group ID',old?.id],['Title',old?.title],['Event IDs',old?.eventIds.join(', ')],['Order',old?.sortMode??'upcoming-first']]);
  if(!result)return false;
  const [id,title,ids,sortMode]=result,eventIds=ids.split(',').map(v=>v.trim()).filter(Boolean);
  if(!validId(id)||eventIds.some(id=>!library.events.some(e=>e.id===id)))throw Error('Check group ID and event IDs.');
  if(old&&old.id!==id)throw Error('Create a new group to use a different ID.');
  replace(library.groups,id,{id,title,eventIds,sortMode});
  if(!library.preferences.selectedGroupId||await choose('Default group','Use this group when a widget has no group parameter?', ['Set as default'])===0){
    library.preferences.selectedGroupId=id;
  }
  return true;
}
async function editMilestones(library){
  const existing=library.events.slice(0,20);
  const choice=await choose('Manual milestones','Choose an event. Momentum shows up to three milestones.',existing.map(e=>e.title));
  if(choice<0)return false;
  const event=existing[choice];
  const entries=Array.from({length:3},(_,i)=>[event.milestones[i]?.title,event.milestones[i]?.state??'pending']);
  const result=await fields('Momentum milestones','Leave a title blank to omit it. States: pending, active, completed.',
    entries.flatMap(([title,state],i)=>[['Milestone '+(i+1),title],['State '+(i+1),state]]));
  if(!result)return false;
  event.milestones=entries.map((_,i)=>({title:result[i*2],state:result[i*2+1]})).filter(m=>m.title);
  if(event.milestones.some(m=>!['pending','active','completed'].includes(m.state)))throw Error('Check milestone states.');
  return true;
}
async function editInstance(library){
  const result=await fields('Save widget instance','Optionally copy Studio configuration first. The saved instance references local event and group IDs.',
    [['Instance ID',''],['Layout key',''],['Event ID (optional)',''],['Group ID (optional)','']]);
  if(!result)return false;
  const [id,layout,eventId,groupId]=result;
  let appearance={};
  const pasted=Pasteboard.pasteString();
  if(pasted)appearance=parse(pasted);
  if(!validId(id)||eventId&&!library.events.some(e=>e.id===eventId)||groupId&&!library.groups.some(g=>g.id===groupId)){
    throw Error('Check instance ID and referenced IDs.');
  }
  replace(library.instances,id,{id,layout:layout||appearance.layout,eventId:eventId||undefined,groupId:groupId||undefined,
    appearance:storedAppearance(appearance,themeInput(appearance)),content:appearance.content,progress:appearance.progress,orbit:appearance.orbit,calendar:appearance.calendar,urgency:appearance.urgency});
  return true;
}
async function setup(store,zone){
  for(;;){
    let data;
    try{data=store.read();}catch(error){await info('Countdown storage',error.message);return 'close';}
    const {library,version}=data;
    const choice=await choose('Tilo Countdown','Manage local events or preview a widget.',[
      'Preview live widget','Preview sample','Create or edit event','Manage group','Edit milestones','Save widget instance',
      'Copy event and group IDs','Import library from clipboard','Export private library to clipboard',
    ]);
    if(choice<0)return 'close';
    if(choice===0)return 'live';
    if(choice===1)return 'demo';
    try{
      let changed=false;
      if(choice===2)changed=await editEvent(library,zone);
      if(choice===3)changed=await editGroup(library);
      if(choice===4)changed=await editMilestones(library);
      if(choice===5)changed=await editInstance(library);
      if(choice===6){
        const ids=[...library.events.map(e=>e.id),...library.groups.map(g=>g.id)].join('\n');
        Pasteboard.copyString(ids);
      }
      if(choice===7){
        const imported=validateLibrary(clipboardJSON(),zone);
        if(await choose('Replace local library?','The previous library remains available as a local backup.', ['Replace library'])===0){
          store.write(imported,version);
        }
      }
      if(choice===8&&await choose('Export private events?','Titles and dates will be copied to the clipboard.', ['Copy private data'])===0){
        Pasteboard.copyString(JSON.stringify(library,null,2));
      }
      if(changed)store.write(library,version);
    }catch(error){await info('Countdown setup',error.message);}
  }
}
module.exports={setup};
