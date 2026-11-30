const {themeInput,storedAppearance}=require('../../themes/resolver');
const {validId,validateEvent}=require('./model');

const empty=()=>({schemaVersion:1,events:[],groups:[],instances:[],preferences:{}});
function unique(rows,key){
  if(new Set(rows.map(row=>row[key])).size!==rows.length)throw Error('Duplicate '+key+'.');
  return rows;
}
function list(value,label){
  if(value===undefined)return [];
  if(!Array.isArray(value)||value.length>500)throw Error('Invalid '+label+' list.');
  return value;
}
function validateLibrary(input,zone,catalog){
  if(!input||input.schemaVersion!==1)throw Error('Unsupported library schema.');
  const events=unique(list(input.events,'event').map(e=>validateEvent(e,zone)),'id');
  const groups=unique(list(input.groups,'group').map(g=>{
    if(!validId(g?.id)||!Array.isArray(g.eventIds)||g.eventIds.some(id=>!validId(id)))throw Error('Invalid group.');
    return {id:g.id,title:typeof g.title==='string'?g.title.trim().slice(0,80):g.id,
      eventIds:[...new Set(g.eventIds)],sortMode:g.sortMode==='manual'?'manual':'upcoming-first'};
  }),'id');
  const instances=unique(list(input.instances,'instance').map(i=>{
    if(!validId(i?.id)||[i.eventId,i.groupId].some(id=>id!=null&&!validId(id)))throw Error('Invalid widget instance.');
    const {id,layout,eventId,groupId,appearance,content,progress,orbit,calendar,urgency}=i;
    const selection=themeInput(i);
    const savedAppearance=appearance==null&&!selection.present?appearance:storedAppearance(appearance,selection,catalog);
    return {id,layout,eventId,groupId,appearance:savedAppearance,content,progress,orbit,calendar,urgency};
  }),'id');
  const p=input.preferences||{};
  const preferences={selectedEventId:validId(p.selectedEventId)?p.selectedEventId:null,
    selectedGroupId:validId(p.selectedGroupId)?p.selectedGroupId:null};
  return {schemaVersion:1,events,groups,instances,preferences};
}
function localStore(fm,zone,catalog){
  const root=fm.joinPath(fm.documentsDirectory(),'Tilo/countdown');
  const backups=fm.joinPath(root,'backups');
  const path=name=>fm.joinPath(backups,name);
  const versions=()=>fm.fileExists(backups)?fm.listContents(backups).filter(s=>/^\d{13}-[a-z0-9]+\.json$/.test(s)).sort().reverse():[];
  function read(){
    const names=versions();
    for(const name of names){
      try{return {library:validateLibrary(JSON.parse(fm.readString(path(name))),zone,catalog),version:name};}
      catch{/* Try the last valid commit. */}
    }
    if(names.length)throw Error('No valid local library backup.');
    return {library:empty(),version:null};
  }
  function write(input,expectedVersion){
    const staged=JSON.stringify(validateLibrary(input,zone,catalog),null,2);
    if(!fm.fileExists(backups))fm.createDirectory(backups,true);
    const stamp=Math.max(Date.now(),expectedVersion?Number(expectedVersion.slice(0,13))+1:0);
    const name=String(stamp).padStart(13,'0')+'-'+Math.random().toString(36).slice(2)+'.json';
    const temporary=path(name+'.tmp');
    fm.writeString(temporary,staged);
    try{
      validateLibrary(JSON.parse(fm.readString(temporary)),zone,catalog);
      if(read().version!==expectedVersion)throw Error('Library changed. Reopen the editor and try again.');
      fm.move(temporary,path(name));
    }finally{
      if(fm.fileExists(temporary))fm.remove(temporary);
    }
    // Committed snapshots are immutable, so a concurrent reader can recover from an older copy.
    return name;
  }
  return {read,write};
}
module.exports={localStore,validateLibrary,empty};
