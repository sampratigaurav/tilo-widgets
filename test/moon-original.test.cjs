const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');
const {configure,layouts,editions,presets,targets,moduleTypes,traversal} = require('../src/widgets/moon/config');
const {DAY,LUNATION,EPOCH,REACHED,classify,meanModel,meanLight,demoTime,countdown,refreshDate,curveSamples} = require('../src/widgets/moon/model');
const {readMoon,VERSION} = require('../src/widgets/moon/provider');
const {diskCells,ringPoint,ringCells,rankFill} = require('../src/components/radial');
const {render} = require('../src/widgets/moon/face');
const {icons} = require('../src/widgets/moon/icons');
const {order} = require('../src/widgets/day/engine');

const sample = Date.parse('2024-04-05T00:00Z');
const estimate = meanModel(demoTime(10.2));

test('Moon registry, options and exact bitmap dimensions',()=>{
  assert.deepEqual(Object.values(layouts).map(x=>x.id),['M','S'].flatMap(f=>Array.from({length:8},(_,i)=>'TM-'+f+'0'+(i+1))));
  assert.equal(configure(null,'small').layout,'luna-mini');
  assert.equal(configure('unknown').layout,'luna');
  assert.equal(configure('{bad').setupError,true);
  assert.equal(configure('halo','medium').layout,'luna');
  assert.equal(configure('halo').ringMode,'decorative');
  assert.equal(configure('crescent').shadowMode,'hidden');
  assert.equal(configure({layout:'terminator',resolution:41}).resolution,33);
  assert.equal(configure({layout:'terminator',lunarDisk:{resolution:41,enableExperimentalResolutions:true}}).resolution,41);
  assert.equal(configure({orientation:'southern-style',rotation:25}).rotation,180);
  assert.equal(configure({layout:'selene',pureDisplay:true}).pureDisplay,false);
  assert.equal(configure({observerLatitude:12,observerLongitude:45}).observerLatitude,undefined);
  assert.equal(Object.keys(icons).length,12);
  assert.ok(Object.values(icons).every(rows=>rows.length===9&&rows.every(row=>/^[01]{9}$/.test(row))));
});

test('Moon mean-cycle acceptance table and phase category boundaries',()=>{
  for(let i=0;i<8;i++){
    const age=LUNATION*i/8,m=meanModel(demoTime(age));
    assert.ok(Math.abs(m.cycle.progress-i/8)<1e-8);
    assert.ok(Math.abs(m.phase.illuminatedFraction-[0,.1464466,.5,.8535534,1,.8535534,.5,.1464466][i])<1e-7);
    assert.equal(m.phase.index,i);
    assert.equal(m.metadata.estimated,true);
    assert.equal(m.physical.distanceKm,null);
  }
  assert.equal(classify(-22.5).index,0);
  assert.equal(classify(22.499).index,0);
  assert.equal(classify(22.5).index,1);
  assert.equal(classify(180).waning,false);
  assert.equal(classify(180.01).waning,true);
  assert.ok(meanModel(EPOCH-1).cycle.progress>.999);
  assert.equal(meanModel(EPOCH).cycle.progress,0);
  assert.equal(estimate.phase.illuminatedFraction.toFixed(2),'0.78');
});

test('Moon ephemeris meets the reference tolerance for four USNO events and two illumination samples',()=>{
  const o=configure();
  const m=readMoon(sample,o);
  assert.equal(m.provider,'ephemeris');
  assert.equal(m.metadata.providerVersion,VERSION);
  const references=['2024-04-08T18:21Z','2024-04-15T19:13Z','2024-04-23T23:49Z','2024-05-01T11:27Z'];
  assert.ok(Object.keys(targets).every((key,i)=>Math.abs(m.events[key].next-Date.parse(references[i]))<5*60000));
  assert.ok(Math.abs(m.phase.illuminatedFraction-.20)<.005);
  assert.ok(Math.abs(readMoon(Date.parse('2024-09-01'),o).phase.illuminatedFraction-.04)<.005);
  assert.ok(m.physical.distanceKm>350000&&m.physical.distanceKm<410000);
  assert.deepEqual(readMoon(sample,configure({timezone:'Asia/Kolkata'})),m);
});

test('Moon event equality, reached window, rollover and adaptive requested refresh',()=>{
  const o=configure({layout:'full-moon',eventTarget:'new-moon'});
  const next=readMoon(sample,o).events['new-moon'].next;
  for(const delta of [-1000,0,REACHED-1,REACHED]){
    const now=next+delta,m=readMoon(now,o),event=m.events['new-moon'];
    assert.equal(m.provider,'ephemeris');
    assert.equal(event.reached,delta>=0&&delta<REACHED);
    if(delta===0){assert.equal(m.cycle.progress,0);assert.equal(+refreshDate(now,m,o),next+REACHED);}
    if(delta===-1000)assert.equal(+refreshDate(now,m,o),next);
    if(delta===REACHED)assert.ok(event.timestamp>now+28*DAY);
  }
  assert.equal(countdown(0).text,'NOW');
  assert.equal(countdown(null).text,'UNAVAILABLE');
  assert.deepEqual(countdown(4*DAY+13.5*3600000),{value:4,unit:'DAYS',secondary:14,secondaryUnit:'H'});
  assert.equal(countdown(1).value,1);
  assert.equal(countdown(3600001).secondary,1);
  for(const [remaining,interval] of [[2*DAY,15],[2*3600000,5],[30*60000,1]]){
    const m={events:{'new-moon':{remaining,next:sample+remaining}}};
    assert.equal(+refreshDate(sample,m,o),sample+interval*60000);
  }
});

test('Moon curves are provider-derived and cached by stable ephemeris lunation',()=>{
  const o=configure({layout:'lunation'});
  const a=readMoon(sample,o),b=readMoon(sample+60000,o);
  assert.equal(a.curve.length,121);
  assert.equal(a.curve,b.curve);
  assert.equal(a.curve[0].timestamp,a.cycle.previousNewMoonMs);
  assert.equal(a.curve.at(-1).timestamp,a.cycle.nextNewMoonMs);
  assert.notEqual(a.curve[60].illumination,1);
  const bad={MoonPhase:()=>NaN};
  assert.equal(readMoon(sample,o,bad).metadata.estimated,true);
  assert.equal(readMoon(sample,configure({allowFallback:false}),bad).phase,null);
  assert.equal(readMoon(NaN,o,bad).provider,'unavailable');
});

test('Moon disk samples mirror and rotate, rings preserve direction, and matrix traversal conserves fill',()=>{
  const energy=grid=>grid.reduce((sum,c)=>sum+c.coverage*c.lightFraction,0);
  for(const n of [11,15,21,31,33,41]){
    const dark=diskCells(n,0,true,0,true),full=diskCells(n,1,true,0,true);
    assert.equal(energy(dark),0);
    assert.ok(full.every(c=>c.lightFraction===1));
    const partial=diskCells(n,.5,true,0,true);
    assert.ok(Math.abs(energy(partial)/energy(full)-.5)<.025);
    const litX=grid=>grid.reduce((sum,c)=>sum+c.x*c.coverage*c.lightFraction,0);
    assert.ok(litX(partial)>0);
    assert.ok(litX(diskCells(n,.5,false,0,true))<0);
    assert.ok(litX(diskCells(n,.5,true,180,true))<0);
  }
  assert.equal(ringCells(72,'clockwise').length,72);
  assert.ok(ringPoint(.25,'clockwise').x>.99&&ringPoint(.25,'counterclockwise').x<-.99);
  for(const direction of traversal){
    const points=order(10,10,direction);
    assert.equal(new Set(points.map(c=>c.x+','+c.y)).size,100);
    assert.equal(points.reduce((sum,_,i)=>sum+rankFill(.784,100,i),0),78.4);
  }
});

test('Moon renders 384 fixed combinations at reference size and smaller size',()=>{
  const model={...estimate,curve:curveSamples(0,LUNATION*DAY,121,(_,p)=>meanLight(p))};
  for(const layout of Object.keys(layouts))for(const palette of Object.keys(editions))for(const preset of Object.keys(presets)){
    const o=configure({layout,palette,preset});
    const [w,h]=o.referenceSize;
    for(const [width,height,density] of [[w,h,3],[Math.round(w*.84),Math.round(h*.84),2]]){
      const face=render(o,model,width,height,density);
      assert.ok(face.length>3,layout);
      for(const cmd of face)assert.ok(cmd.w>0&&cmd.h>0&&cmd.x>=0&&cmd.y>=0&&cmd.x+cmd.w<=width+.01&&
        cmd.y+cmd.h<=height+.01,layout+' '+JSON.stringify(cmd));
    }
  }
  for(let i=0;i<moduleTypes.length;i+=4){
    const o=configure({layout:'observatory',modules:moduleTypes.slice(i,i+4)});
    assert.ok(render(o,model,...o.referenceSize).length>10);
  }
  const phaseStrip=configure('phases');
  const commands=render(phaseStrip,model,...phaseStrip.referenceSize);
  const tileIndex=commands.findIndex(c=>c.color==='#101010');
  assert.ok(tileIndex>=0&&commands.slice(tileIndex+1).some(c=>c.color==='#FFFFFF'&&c.x>133&&c.x<166));
  const compact=render(configure({showEstimateLabel:false}),model,338,158);
  assert.ok(compact.some(c=>c.type==='text'&&c.text==='EST.'));
  const crescent=configure('crescent');
  const blank={...meanModel(EPOCH),metadata:{estimated:false,isIllustrative:false}};
  assert.equal(render(crescent,blank,...crescent.referenceSize).length,0);
  const o=configure({layout:'terminator',enableExperimentalResolutions:true,resolution:41,pureDisplay:true});
  assert.ok(render(o,model,...o.referenceSize).length>1000);
});

test('Moon standalone exercises offline native Retina rendering for every live layout',async()=>{
  const source=readFileSync(join(__dirname,'../dist/Tilo-Moon.js'),'utf8');
  for(const [layout,{family}] of Object.entries(layouts)){
    let widget,finished=false;
    class Widget{
      setPadding(){} addSpacer(){}
      addImage(img){this.img=img;return{applyFittingContentMode(){},centerAlignImage(){}};}
    }
    await runInNewContext('(async()=>{\n'+source+'\n})()',{
      config:{runsInWidget:true,widgetFamily:family},args:{widgetParameter:JSON.stringify({layout})},
      Device:{screenSize:()=>({width:390,height:844}),screenScale:()=>3},
      Request:class{constructor(){throw Error('unexpected network request');}},
      Location:{current(){throw Error('unexpected location access');}},
      Script:{setWidget:value=>{widget=value;},complete:()=>{finished=true;}},
      ListWidget:Widget,Size:class{},Color:class{},Rect:class{},Path:class{addRoundedRect(){}},
      Font:{systemFont(){},regularMonospacedSystemFont(){}},DrawContext:class{
        setFillColor(){} fillRect(){} addPath(){} fillPath(){} setFont(){} setTextColor(){}
        setTextAlignedLeft(){} setTextAlignedCenter(){} setTextAlignedRight(){} drawTextInRect(){}
        getImage(){return {retina:this.respectScreenScale,opaque:this.opaque};}
      },
    });
    assert.ok(finished&&widget.img.retina&&widget.img.opaque&&widget.refreshAfterDate);
  }
});
