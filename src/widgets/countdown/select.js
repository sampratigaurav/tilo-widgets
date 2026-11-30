const {resolveTheme,themeInput}=require('../../themes/resolver');
const {parse,configure}=require('./config');
const {normalize,upcoming,compare}=require('./model');

function widgetModel(parameter,family,library,now,zone,catalog){
  let p=parse(parameter);
  let selection=themeInput(p);
  if(p.instanceId){
    const saved=library.instances.find(i=>i.id===p.instanceId);
    if(!saved)p={...p,setupError:true};
    else {
      const overrides=p;
      selection=themeInput(overrides,saved.appearance);
      p={...saved,...overrides};
      for(const key of ['appearance','content','progress','orbit','calendar','urgency'])p[key]={...saved[key],...overrides[key]};
    }
  }
  const theme=resolveTheme(selection.value,catalog);
  const active=library.events.filter(e=>!e.completion.archived);
  const selected=p.eventId??(p.groupId?null:library.preferences.selectedEventId);
  const groupId=p.groupId??library.preferences.selectedGroupId;
  const group=library.groups.find(g=>g.id===groupId);
  let options=configure(p,family,undefined,catalog,theme);
  if((p.groupId&&!group)||(p.eventId&&!library.events.some(e=>e.id===p.eventId)))options={...options,setupError:true};
  const pool=group?group.eventIds.map(id=>active.find(e=>e.id===id)).filter(Boolean):active;
  const normalized=new Map();
  const normalizedEvent=e=>{
    if(!normalized.has(e.id))normalized.set(e.id,normalize(e,now,zone));
    return normalized.get(e.id);
  };
  const rows=pool.map(normalizedEvent).filter(m=>m.status!=='archived');
  const next=upcoming(rows,now,rows.length);
  const explicit=library.events.find(e=>e.id===selected);
  let primary=explicit?normalizedEvent(explicit):next[0]??rows[0];
  if(primary?.status==='archived'&&!p.eventId)primary=next[0]??rows[0];
  if(!selected&&['since','since-mini'].includes(options.layout)){
    primary=rows.filter(m=>m.status==='count-up'||m.event.mode==='count-up').sort((a,b)=>compare(b,a))[0]??primary;
  }
  options={...configure(p,family,primary?.event,catalog,theme),setupError:options.setupError};
  const manual=(p.sortMode??group?.sortMode)==='manual';
  const dashboard=(manual?rows:next).filter(e=>e!==primary);
  const history=rows.filter(e=>e.targetMs<now).sort(compare).slice(-2);
  const future=next.filter(e=>e.targetMs>now).slice(0,3);
  const visible={
    timeline:next.slice(0,3),duality:[primary,dashboard[0]],observatory:[primary,...dashboard.slice(0,3)],
    'command-center':[primary,...dashboard.slice(0,3)],chronicle:[...history,...future],
  }[options.layout]??[primary];
  return {options,model:{primary,next,dashboard,history,future,now,all:visible.filter(Boolean)}};
}
module.exports={widgetModel};
