const {test}=require('node:test');
const assert=require('node:assert/strict');
const {configure,layouts,editions,presets,traversal}=require('../src/widgets/day/config');
const {dayModel,percentage,durations,cells,dimensions,order,sand}=require('../src/widgets/day/engine');
const {render}=require('../src/widgets/day/face');
const {icons}=require('../src/widgets/day/icons');
const {join}=require('node:path');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');

const sample=Date.parse('2026-11-29T18:00Z');
const opts=(extra={})=>configure({timezone:'UTC',...extra});
const hour=3600000,minute=60000;

test('Day has 16 stable IDs, nine exact bitmap dimensions and family defaults',()=>{
  assert.deepEqual(Object.values(layouts).map(l=>l.id),['M','S'].flatMap(f=>Array.from({length:8},(_,i)=>'TD-'+f+'0'+(i+1))));
  assert.equal(Object.keys(icons).length,9);
  assert.ok(Object.values(icons).every(rows=>rows.length===9&&rows.every(row=>/^[01]{9}$/.test(row))));
  assert.equal(configure('bad','small').layout,'percent');
  assert.equal(configure('stack','medium').layout,'continuum');
  assert.equal(opts({layout:'awake'}).mode,'waking-hours');
  assert.equal(opts({layout:'awake-mini',fillDirection:'spiral'}).fillDirection,'horizontal');
  assert.equal(opts({layout:'grid-144',resolution:1440}).resolution,144);
  assert.equal(opts({layout:'grid-144',resolution:1440,enableExperimentalResolutions:true}).resolution,1440);
  assert.equal(opts({layout:'mosaic-mini',resolution:288}).resolution,96);
});

test('Day uses real civil boundaries including 23- and 25-hour days',()=>{
  for(const h of [0,6,12,18,23]){
    const m=dayModel(sample+(h-18)*hour,opts());
    assert.equal(m.fraction,h/24);
    assert.equal(m.elapsed+m.remaining,24*hour);
  }
  const eastern=opts({timezone:'America/New_York'});
  assert.equal(dayModel(Date.parse('2026-03-08T16:00Z'),eastern).duration,23*hour);
  assert.equal(dayModel(Date.parse('2026-11-01T17:00Z'),eastern).duration,25*hour);
  const prior=dayModel(Date.parse('2026-12-31T23:59Z'),opts());
  assert.equal(new Date(prior.end).toISOString(),'2027-01-01T00:00:00.000Z');
  assert.equal(dayModel(sample,opts({timezone:'invalid/timezone'})).c.fallback,true);
});

test('Day handles waking, working, invalid, and overnight schedules',()=>{
  const awake=dayModel(sample,opts({layout:'awake'}));
  assert.equal(awake.fraction,11/16);
  assert.equal(percentage(awake.fraction,1),'68.8');
  assert.equal(dayModel(sample,opts({mode:'working-hours'})).state,'complete');
  assert.equal(dayModel(sample-10*hour,opts({mode:'working-hours'})).state,'before');
  const overnight={mode:'custom',customStart:'22:00',customEnd:'06:00'};
  assert.equal(dayModel(sample+10*hour,opts(overnight)).fraction,6/8);
  assert.equal(dayModel(sample+14*hour,opts(overnight)).state,'complete');
  assert.equal(dayModel(sample+14*hour,opts({...overnight,overnightGapState:'waiting'})).state,'before');
  assert.equal(dayModel(sample,opts({...overnight,customEnd:'22:00'})).state,'invalid');
  assert.equal(dayModel(sample,opts({...overnight,customStart:'24:00'})).state,'invalid');
});

test('Day rounding, interval direction and matrix traversals preserve their invariants',()=>{
  assert.equal(percentage(0.99999,0),'99');
  assert.equal(percentage(0.99999,1),'99.9');
  assert.equal(percentage(1,1),'100.0');
  assert.equal(durations(minute+1,true).total,2);
  assert.equal(durations(minute+1).total,1);
  for(const n of [24,48,96,144,288,1440]){
    const [cols,rows]=dimensions(n,'medium');
    for(const pattern of traversal)assert.equal(new Set(order(cols,rows,pattern).map(c=>c.x+','+c.y)).size,n);
    const elapsed=cells(0.75,n),remaining=cells(0.75,n,'remaining');
    assert.equal(elapsed.reduce((s,c)=>s+c.fill,0)+remaining.reduce((s,c)=>s+c.fill,0),n);
    assert.equal(remaining.findIndex(c=>c.current),n*0.75);
    assert.equal(cells(1,n).some(c=>c.current),false);
  }
  for(const p of [0,0.13,0.75,1]){
    const s=sand(p);
    assert.ok(Math.abs([...s.upper,...s.lower].reduce((total,c)=>total+c.fill,0)-35)<1e-9);
  }
});

test('Day validates four phases and requests an appropriate next refresh',()=>{
  assert.equal(dayModel(sample,opts({layout:'pulse'})).phases[3].fraction,0);
  const extra={layout:'pulse',mode:'custom',customStart:'22:00',customEnd:'06:00'};
  const overnight=dayModel(sample+10*hour,opts(extra));
  assert.equal(overnight.phases[0].duration,2*hour);
  const phases=[['22:00','00:00'],['00:00','02:00'],['02:00','04:00'],['04:00','06:00']]
    .map(([start,end])=>({start,end}));
  assert.equal(dayModel(sample+10*hour,opts({...extra,phaseDefinitions:phases})).phases[3].state,'active');
  assert.equal(dayModel(sample,opts({...extra,phaseDefinitions:phases.slice(1)})).phaseError,true);
  assert.equal(+dayModel(sample,opts()).refresh,sample+minute);
  assert.equal(+dayModel(sample,opts({layout:'grid-144',pureDisplay:true,fractionalFill:false})).refresh,sample+10*minute);
});

test('Day renders all 384 appearance combinations at reference and smaller sizes',()=>{
  for(const [layout,spec] of Object.entries(layouts))for(const palette of Object.keys(editions))
    for(const preset of Object.keys(presets)){
      const o=opts({layout,palette,preset}),m=dayModel(sample,o);
      const [w,h]=o.referenceSize;
      for(const [width,height,density] of [[w,h,3],[Math.round(w*0.89),Math.round(h*0.89),2]]){
        const face=render(o,m,width,height,density);
        assert.ok(face.length>3,spec.id);
        for(const item of face)assert.ok(item.w>0&&item.h>0&&item.x>=0&&item.y>=0&&item.x+item.w<=width+0.01&&
          item.y+item.h<=height+0.01,spec.id+' '+JSON.stringify(item));
      }
    }
});

test('Day supports pure artwork and the experimental matrix',()=>{
  for(const [layout,spec] of Object.entries(layouts)){
    if(!spec.pure)continue;
    const o=opts({layout,pureDisplay:true,resolution:1440,enableExperimentalResolutions:true});
    const face=render(o,dayModel(sample,o),...o.referenceSize);
    assert.ok(face.length>0);
    assert.ok(!face.some(c=>c.type==='text'),layout);
  }
});

test('the standalone creates all native faces without network reads in demo mode',async()=>{
  const source=readFileSync(join(__dirname,'../dist/Tilo-Day.js'),'utf8');
  for(const [layout,{family}] of Object.entries(layouts)){
    let widget,finished=false;
    class Widget{setPadding(){} addSpacer(){} addImage(img){this.img=img;return{applyFittingContentMode(){},centerAlignImage(){}};}}
    await runInNewContext('(async()=>{\n'+source+'\n})()',{
      config:{runsInWidget:true,widgetFamily:family},args:{widgetParameter:JSON.stringify({layout,demo:true})},
      Device:{locale:()=> 'en-GB',screenSize:()=>({width:390,height:844}),screenScale:()=>3},
      Request:class{constructor(){throw Error('unexpected network request');}},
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
