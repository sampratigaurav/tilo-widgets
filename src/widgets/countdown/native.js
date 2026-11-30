const {deviceSize,imageFor}=require('../../platform/scriptable/image');
const {layoutFor,original,parse}=require('./config');
const {refreshDate}=require('./model');
const {deviceZone}=require('./time');
const {localStore,empty}=require('./store');
const {widgetModel}=require('./select');
const {sample}=require('./demo');
const {render}=require('./face');
const {setup}=require('./setup');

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
    widget.addText('Tilo Countdown · Use Small, Medium or Large').textColor=new Color(original.white);
  }else{
    let p=parse(args.widgetParameter||defaultParameter);
    const zone=deviceZone();
    const store=localStore(FileManager.local(),zone);
    if(config.runsInApp&&!p.demo){
      const action=await setup(store,zone);
      if(action==='close'){Script.complete();return;}
      if(action==='demo')p={...p,demo:true};
    }
    let library,now;
    if(p.demo){
      const demo=sample(layoutFor(p,family).layout);
      library=demo.library;now=demo.now;p={...demo.parameter,...p};
    }else{
      now=Date.now();
      try{library=store.read().library;}catch{library=empty();p={...p,setupError:true};}
    }
    const {options,model}=widgetModel(p,family,library,now,p.demo?'UTC':zone);
    widget.backgroundColor = new Color(options.theme.tokens.background);
    const [w,h]=nativeSize(Device.screenSize(),options.family);
    widget.setPadding(0,0,0,0);
    widget.refreshAfterDate=p.demo?new Date(Date.now()+30*60000):refreshDate(now,model.all,options);
    widget.addSpacer();
    const image=widget.addImage(imageFor(render(options,model,w,h,Device.screenScale()),w,h,options.theme.tokens));
    image.imageSize=new Size(w,h);
    image.applyFittingContentMode();
    image.centerAlignImage();
    widget.addSpacer();
    if(config.runsInApp){
      if(options.family==='small')await widget.presentSmall();
      else if(options.family==='large')await widget.presentLarge();
      else await widget.presentMedium();
    }
  }
  if(config.runsInWidget)Script.setWidget(widget);
  Script.complete();
}
module.exports={run};
