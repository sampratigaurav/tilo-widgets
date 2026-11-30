const {validateProfile,normalize,validId}=require('./model');
const {validateLibrary}=require('./store');
const {registry,publicParameter,parse}=require('./config');
const icons=require('./icons');

async function choose(title,message,actions,destructive=false){
  const a=new Alert();
  a.title=title;a.message=message;
  for(const label of actions){
    if(destructive)a.addDestructiveAction(label);
    else a.addAction(label);
  }
  a.addCancelAction('Back');
  return a.presentSheet();
}
async function fields(title,message,inputs){
  const a=new Alert();
  a.title=title;a.message=message;
  for(const [label,value] of inputs)a.addTextField(label,value??'');
  a.addAction('Save');a.addCancelAction('Cancel');
  if(await a.presentAlert()!==0)return null;
  return inputs.map((_,i)=>a.textFieldValue(i).trim());
}
async function info(title,message){
  const a=new Alert();a.title=title;a.message=message;a.addAction('OK');
  await a.presentAlert();
}
const replace=(items,key,value)=>{
  const i=items.findIndex(item=>item.id===key);
  if(i<0)items.push(value);else items[i]=value;
};
function checked(profile,zone){
  const result=validateProfile(profile,zone);
  if(normalize(result,Date.now()).status!=='ready')throw Error('The birth date must be on or before today in the chosen timezone.');
  return result;
}
async function editProfile(library,zone){
  const old=library.profile,b=old?.birth,vis=old?.visualization;
  const values=await fields(old?'Edit Life profile':'Create Life profile',
    'Your birth date stays on this device. Enter an IANA timezone or keep the device timezone shown.',
    [['Birth date YYYY-MM-DD',b?.date],['Profile timezone',b?.timezone??zone]]);
  if(!values)return false;
  const [date,timezone]=values;
  library.profile=checked({...old,id:old?.id??'personal-life',birth:{date,timezone},visualization:vis??{}},zone);
  return true;
}
async function editHorizon(library,zone){
  const p=library.profile;
  const presets=[70,80,90,100,120];
  const choice=await choose('Visualization horizon','Optional range for artwork. Your actual age continues beyond it.',
    ['No horizon',...presets.map(n=>n+' years'),'Custom','Confirm Century’s fixed 100 years','Clear Century confirmation']);
  if(choice<0)return false;
  if(choice===7){
    if(await choose('Century','Enable the Century layout with its fixed 100-year visualization range?', ['Confirm 100 years'])!==0)return false;
    p.visualization.centuryConfirmed=true;return true;
  }
  if(choice===8){p.visualization.centuryConfirmed=false;return true;}
  let years=choice?presets[choice-1]:null;
  if(choice===6){
    const input=await fields('Custom horizon','Enter a whole number from 1 to 150.',
      [['Years',String(p.visualization.horizonYears??'')]]);
    if(!input)return false;
    years=Number(input[0]);
  }
  library.profile=checked({...p,visualization:{...p.visualization,horizonYears:years}},zone);
  return true;
}
async function editPreferences(library,zone){
  const p=library.profile;
  const values=await fields('Life preferences',
    'Philosophy: presence, perspective or reflection. Leap birthdays: february-28 or march-1. Weeks: birthday-year or continuous. Message visibility: show or hide.',
    [['Philosophy',p.visualization.philosophy],['Leap birthday',p.anniversaries.leapDayPolicy],
      ['Week rows',p.visualization.weekMode],['Personal message',p.personalMessage],['Message visibility',p.showPersonalMessage?'show':'hide']]);
  if(!values)return false;
  const [philosophy,leapDayPolicy,weekMode,personalMessage,visibility]=values;
  const allowed=[['presence','perspective','reflection'],['february-28','march-1'],['birthday-year','continuous']].every((a,i)=>a.includes(values[i]));
  if(!allowed||!['show','hide'].includes(visibility))throw Error('Check the selected preferences.');
  library.profile=checked({...p,visualization:{...p.visualization,philosophy,weekMode},
    anniversaries:{...p.anniversaries,leapDayPolicy},personalMessage,showPersonalMessage:visibility==='show'},zone);
  return true;
}
async function editMilestones(library,zone){
  const p=library.profile, rows=p.milestones;
  const choice=await choose('Milestones','Dates control memory and future colors. Achievement is set manually.',[
    'Add milestone',...rows.map(m=>m.title+(m.visible?'':' (hidden)')),
  ]);
  if(choice<0)return false;
  const old=rows[choice-1];
  if(old){
    const action=await choose(old.title,'Hidden milestones remain local and are omitted from widget artwork.',
      ['Edit',old.visible?'Hide':'Show','Remove']);
    if(action<0)return false;
    if(action===1){old.visible=!old.visible;return true;}
    if(action===2){
      if(await choose('Remove milestone?','This removes the milestone from the active profile.', ['Remove'],true)!==0)return false;
      p.milestones=rows.filter(m=>m.id!==old.id);return true;
    }
  }
  const inputs=await fields(old?'Edit milestone':'Add milestone',
    'Achievement: unspecified, achieved or not-achieved. Optional color uses #RRGGBB.',
    [['Title',old?.title],['Date YYYY-MM-DD',old?.date],['Icon key',old?.icon??'memory'],['Color',old?.color],['Achievement',old?.achievement??'unspecified']]);
  if(!inputs)return false;
  const [title,date,icon,color,achievement]=inputs;
  if(!Object.keys(icons).includes(icon)||color&&!/^#[A-Fa-f0-9]{6}$/.test(color)||!['unspecified','achieved','not-achieved'].includes(achievement)){
    throw Error('Check icon, color and achievement.');
  }
  const id=old?.id??'milestone-'+Date.now().toString(36);
  replace(rows,id,{...old,id,title,date,icon,color,achievement});
  library.profile=checked(p,zone);
  return true;
}
async function editInstance(library){
  const values=await fields('Save widget instance',
    'Copy appearance JSON from Studio first if you want to use it. Enter a layout key and a reusable instance ID.',
    [['Instance ID',''],['Layout key',library.preferences.previewLayout??'age']]);
  if(!values)return false;
  const [id,layout]=values;
  if(!validId(id)||!Object.keys(registry).includes(layout))throw Error('Check the instance ID and layout key.');
  const p=parse(Pasteboard.pasteString());
  const appearance=publicParameter(p.setupError?{}:p,layout);
  const profileId=library.profile.id;
  replace(library.instances,id,{id,profileId,layout,appearance});
  await info('Instance saved','Use {"instanceId":"'+id+'"} as the Scriptable partner widget’s parameter.');
  return true;
}
async function setup(store,zone){
  for(;;){
    const {library,version,damaged}=store.read();
    const p=library.profile;
    const action=await choose('Tilo Life',damaged?'Local data could not be recovered. Import a profile, create one, or preview the sample.':
      'Set up your local profile or preview a widget.',[
      'Preview live','Preview fictional sample',p?'Edit Life profile':'Create Life profile','Choose visualization horizon',
      'Life preferences','Manage milestones','Save widget instance','Copy appearance only','Import private profile',
      'Export private profile','Delete profile and backups',
    ]);
    if(action<0)return {action:'close'};
    if(action<2){
      const value=await fields('Preview layout','Use a Small, Medium or Large Life layout key.',[['Layout',library.preferences.previewLayout??'existence']]);
      if(!value)continue;
      if(!Object.keys(registry).includes(value[0])){await info('Invalid layout','Check the layout key in the Life guide.');continue;}
      return {action:action===0?'live':'demo',layout:value[0]};
    }
    try{
      let changed=false;
      if([3,4,5,6,9].includes(action)&&!p){await info('Life setup','Create a profile first.');continue;}
      if(action===2)changed=await editProfile(library,zone);
      if(action===3)changed=await editHorizon(library,zone);
      if(action===4)changed=await editPreferences(library,zone);
      if(action===5)changed=await editMilestones(library,zone);
      if(action===6)changed=await editInstance(library);
      if(action===7){
        const values=await fields('Appearance export','Copy safe appearance settings. Birth dates, milestones and messages stay out of this export.',
          [['Instance ID (optional)',''],['Layout for default appearance',library.preferences.previewLayout??'age']]);
        if(!values)continue;
        const saved=values[0]?library.instances.find(i=>i.id===values[0]):null;
        if(values[0]&&!saved)throw Error('Unknown instance ID.');
        Pasteboard.copyString(JSON.stringify(saved?publicParameter(saved.appearance,saved.layout):publicParameter({},values[1])));
      }
      if(action===8){
        const raw=Pasteboard.pasteString();
        if(!raw)throw Error('Copy private profile JSON first.');
        const next=validateLibrary(JSON.parse(raw),zone);
        if(!next.profile)throw Error('The import contains no profile.');
        checked(next.profile,zone);
        if(await choose('Import private profile?','This replaces the active profile. Previous versions stay in local backups.', ['Import'])===0){
          store.write(next,version);
        }
      }
      if(action===9&&await choose('Export private profile?','Birth date, milestones and messages will be copied to the clipboard.', ['Copy private data'])===0){
        Pasteboard.copyString(JSON.stringify(library,null,2));
      }
      if(action===10&&await choose('Delete Life data?','This permanently removes your profile, milestones, instances, and every local Life backup.', ['Delete Life data'],true)===0){
        store.remove(version);
      }
      if(changed)store.write(library,version);
    }catch(error){await info('Life setup',error.message);}
  }
}
module.exports={setup};
