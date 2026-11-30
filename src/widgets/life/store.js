const {themeInput,storedAppearance}=require('../../themes/resolver');
const {validId,validateProfile}=require('./model');
const {parse,publicParameter}=require('./config');

const empty=()=>({schemaVersion:1,profile:null,instances:[],preferences:{}});
function migrate(value){
  if(value?.schemaVersion===1&&value.birth&&!value.profile){
    return {...empty(),profile:value};
  }
  if(value?.schemaVersion===0&&value.birthDate){
    const {id,birthDate,timezone,horizonYears,milestones}=value;
    return {...empty(),profile:{id:id??'personal-life',birth:{date:birthDate,timezone},visualization:{horizonYears},milestones}};
  }
  return value;
}
function validateLibrary(input,zone,catalog){
  const data=migrate(input);
  if(!data||data.schemaVersion!==1)throw Error('Unsupported Life profile version.');
  const profile=data.profile==null?null:validateProfile(data.profile,zone);
  const instances=data.instances??[];
  if(!Array.isArray(instances)||instances.length>100)throw Error('Invalid widget instance list.');
  const saved=instances.map(item=>{
    if(!validId(item?.id)||!profile||item.profileId!==profile.id)throw Error('Invalid widget instance reference.');
    const selection=themeInput(item);
    const p={...item.appearance,...item.content,layout:item.layout};
    if(selection.present)p.theme=selection.value;
    else delete p.theme;
    const appearance=publicParameter(p,undefined,catalog);
    return {id:item.id,profileId:item.profileId,layout:appearance.layout,
      appearance:storedAppearance(appearance,selection,catalog)};
  });
  if(new Set(saved.map(i=>i.id)).size!==saved.length)throw Error('Duplicate widget instance ID.');
  return {schemaVersion:1,profile,instances:saved,preferences:{
    previewLayout:typeof data.preferences?.previewLayout==='string'?publicParameter({layout:data.preferences.previewLayout}).layout:null,
  }};
}
function localStore(fm,zone,catalog){
  const root=fm.joinPath(fm.documentsDirectory(),'Tilo/Life');
  const revisions=fm.joinPath(root,'backups');
  const path=name=>fm.joinPath(revisions,name);
  const names=()=>fm.fileExists(revisions)?fm.listContents(revisions).filter(p=>/^\d{13}-[a-z0-9]+\.json$/.test(p)).sort().reverse():[];
  function read(){
    const entries=names();
    for(const name of entries){
      try{return {library:validateLibrary(JSON.parse(fm.readString(path(name))),zone,catalog),version:name};}
      catch{/* Recover from the preceding valid snapshot. */}
    }
    return {library:empty(),version:entries[0]??null,damaged:entries.length>0};
  }
  function write(input,expectedVersion){
    const data=validateLibrary(input,zone,catalog);
    if(!fm.fileExists(revisions))fm.createDirectory(revisions,true);
    const revision=Math.max(Date.now(),expectedVersion?Number(expectedVersion.slice(0,13))+1:0);
    const filename=String(revision).padStart(13,'0')+'-'+Math.random().toString(36).slice(2)+'.json';
    const staging=path(filename+'.tmp');
    fm.writeString(staging,JSON.stringify(data,null,2));
    try{
      validateLibrary(JSON.parse(fm.readString(staging)),zone,catalog);
      if(read().version!==expectedVersion)throw Error('Life changed. Reopen setup and try again.');
      fm.move(staging,path(filename));
    }finally{
      if(fm.fileExists(staging))fm.remove(staging);
    }
    return filename;
  }
  function remove(expectedVersion){
    if(read().version!==expectedVersion)throw Error('Life changed. Reopen setup and try again.');
    if(fm.fileExists(root))fm.remove(root);
  }
  return {read,write,remove};
}
function resolveParameter(input,library){
  const p=parse(input);
  if(!p.instanceId)return p;
  const instance=library.instances.find(item=>item.id===p.instanceId);
  if(!instance)return {...p,setupError:true};
  const selection=themeInput(p,instance.appearance);
  const merged={...instance.appearance,...p.appearance,...p.content,...p,layout:p.layout??instance.layout};
  if(selection.present)merged.theme=selection.value;
  else delete merged.theme;
  return merged;
}
module.exports={empty,migrate,validateLibrary,localStore,resolveParameter};
