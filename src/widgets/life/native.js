const {deviceSize,imageFor}=require('../../platform/scriptable/image');
const {deviceZone}=require('../../core/civil-time');
const {parse,configure,original}=require('./config');
const {normalize,refreshDate}=require('./model');
const {localStore,resolveParameter}=require('./store');
const {sample}=require('./demo');
const {setup}=require('./setup');
const {render}=require('./face');

function nativeSize(screen,family){
  if(family==='small')return deviceSize(screen,'small');
  const [w,h]=deviceSize(screen,'medium');
  return [w,family==='large'?w+Math.round(h*.105):h];
}
async function run(defaultParameter){
  const widget=new ListWidget();
  widget.backgroundColor=new Color(original.background);
  const family=config.widgetFamily;
  if(config.runsInWidget&&!['small','medium','large'].includes(family)){
    widget.addText('Tilo Life · Use Small, Medium or Large').textColor=new Color(original.white);
  }else{
    let p=parse(args.widgetParameter||defaultParameter);
    const store=localStore(FileManager.local(),deviceZone());
    if(config.runsInApp&&!p.demo){
      const choice=await setup(store,deviceZone());
      if(choice.action==='close'){Script.complete();return;}
      p={...p,layout:choice.layout,demo:choice.action==='demo'};
    }
    const library=store.read().library;
    p=resolveParameter(p,library);
    const now=Date.now(), demo=p.demo?sample():null;
    const profile=demo?.profile??library.profile;
    const o=configure(p.demo?{showHorizonPercentage:true,showBirthEntry:true,...p}:p,family,profile);
    widget.backgroundColor = new Color(o.theme.tokens.background);
    const m=normalize(profile,demo?.now??now);
    const [width,height]=nativeSize(Device.screenSize(),o.family);
    widget.setPadding(0,0,0,0);
    widget.refreshAfterDate=demo?new Date(now+3600000):refreshDate(now,m);
    widget.addSpacer();
    const image=widget.addImage(imageFor(render(o,m,width,height,Device.screenScale()),width,height,o.theme.tokens));
    image.imageSize=new Size(width,height);image.applyFittingContentMode();image.centerAlignImage();
    widget.addSpacer();
    if(config.runsInApp){
      if(o.family==='small')await widget.presentSmall();
      else if(o.family==='large')await widget.presentLarge();
      else await widget.presentMedium();
    }
  }
  if(config.runsInWidget)Script.setWidget(widget);
  Script.complete();
}
module.exports={run};
