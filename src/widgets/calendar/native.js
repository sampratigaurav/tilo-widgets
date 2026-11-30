const { deviceSize,imageFor } = require('../../platform/scriptable/image');
const { configure,read,accountId,layouts,original } = require('./config');
const { fetchCalendar } = require('./provider');
const { clock,modelFor,refreshDate } = require('./engine');
const { render } = require('./face');
const { demo } = require('./demo');

function store(profile){
  const name='tilo.calendar.settings.'+profile;
  return {
    read(){try{return Keychain.contains(name)?JSON.parse(Keychain.get(name)):{};}catch{return {};}},
    save(value){Keychain.set(name,JSON.stringify(value));},
  };
}
async function notice(title,message){
  const alert=new Alert();
  alert.title=title; alert.message=message; alert.addAction('OK'); await alert.presentAlert();
}
async function setup(prefs,profile){
  const menu=new Alert();
  menu.title='Tilo Calendar · '+profile;
  menu.addAction('Preview on device');menu.addAction('Preview fictional events');
  menu.addAction('Choose calendar sources');menu.addAction('Choose event privacy');menu.addCancelAction('Close');
  const selected=await menu.presentSheet();
  if(selected===0)return 'live';
  if(selected===1)return 'demo';
  const saved=prefs.read();
  if(selected===2){
    const menu=new Alert();menu.title='Calendar sources';
    menu.addAction('Disable event access');menu.addAction('All permitted calendars');menu.addAction('Select calendars');menu.addCancelAction('Cancel');
    const choice=await menu.presentSheet();
    if(choice===0)prefs.save({...saved,selectionMode:'none',selectedCalendarIds:[]});
    if(choice===1||choice===2){
      try{
        const permitted=await Calendar.forEvents();
        if(!Array.isArray(permitted)||!permitted.length){
          await notice('No calendars available','Check Scriptable’s calendar permissions in Settings.');
          return 'close';
        }
        if(choice===1)prefs.save({...saved,selectionMode:'all',selectedCalendarIds:[]});
        else {
          const allowed=new Set(permitted.map(calendar=>calendar.identifier));
          const result=await Calendar.presentPicker(true);
          const ids=Array.isArray(result)?result.map(calendar=>calendar.identifier).filter(id=>allowed.has(id)):[];
          prefs.save({...saved,selectionMode:'selected',selectedCalendarIds:ids});
        }
      }catch{await notice('Calendar access unavailable','Check Scriptable’s full calendar access in Settings and try again.');}
    }
  }
  if(selected===3){
    const privacy=['busy','hidden','full','date-only'];
    const menu=new Alert();menu.title='Event privacy';
    menu.addAction('Busy only');menu.addAction('Hidden titles');menu.addAction('Full titles');
    menu.addAction('Date only');menu.addCancelAction('Cancel');
    const choice=await menu.presentSheet();
    if(choice>=0&&choice<privacy.length)prefs.save({...saved,eventDetails:privacy[choice]});
  }
  return 'close';
}
function nativeSize(screen,family){
  if(family==='small')return deviceSize(screen,'small');
  const [w,h]=deviceSize(screen,'medium');
  return [w,family==='large'?w+Math.round(h*0.105):h];
}

async function run(defaultParameter){
  const widget=new ListWidget();
  widget.backgroundColor=new Color(original.background);
  const family=config.widgetFamily;
  if(config.runsInWidget&&!['small','medium','large'].includes(family)){
    widget.addText('Tilo Calendar · Small, Medium or Large').textColor=new Color(original.white);
  }else{
    const input=args.widgetParameter||defaultParameter;
    const prefs=store(accountId(read(input).profile));
    const o=configure(input,family,prefs.read());
    widget.backgroundColor = new Color(o.theme.tokens.background);
    if(config.runsInApp){
      const mode=await setup(prefs,o.profile);
      if(mode==='close'){Script.complete();return;}
      if(mode==='demo')o.demo=true;
    }
    const now=o.demo?Date.parse('2026-11-29T12:45:00Z'):Date.now();
    const opts=o.demo?{...o,timezone:'Asia/Kolkata',locale:'en-GB',completedEvents:'show',eventDetails:'full'}:o;
    const c=clock(opts,Device.locale());
    const spec=layouts[opts.layout];
    const io={calendars:()=>Calendar.forEvents(),between:(start,end,sources)=>CalendarEvent.between(start,end,sources)};
    const source=opts.demo?demo(now,c,opts):await fetchCalendar(now,c,opts,io,spec);
    const model=modelFor(now,c,opts,source,spec);
    const [w,h]=nativeSize(Device.screenSize(),opts.family);
    const face=render(opts,model,w,h,Device.screenScale());
    widget.setPadding(0,0,0,0);
    widget.refreshAfterDate=opts.demo?new Date(Date.now()+15*60000):refreshDate(now,c,model,source.status==='available'&&spec.access!=='none');
    if(!opts.demo&&(source.status==='available'||spec.access==='none'))widget.url='calshow:';
    widget.addSpacer();
    const image=widget.addImage(imageFor(face,w,h,opts.theme.tokens));
    image.imageSize=new Size(w,h);image.applyFittingContentMode();image.centerAlignImage();
    widget.addSpacer();
    if(config.runsInApp){
      if(opts.family==='small')await widget.presentSmall();
      else if(opts.family==='large')await widget.presentLarge();
      else await widget.presentMedium();
    }
  }
  if(config.runsInWidget)Script.setWidget(widget);
  Script.complete();
}
module.exports={run,nativeSize,setup};
