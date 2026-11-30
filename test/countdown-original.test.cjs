const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const {registry,configure,editions,presets,traversal}=require('../src/widgets/countdown/config');
const {DAY,HOUR,MINUTE,parseCivil,zoneClock,civilOccurrence}=require('../src/widgets/countdown/time');
const {validateEvent,normalize,formatDuration,journeyAt,calendarCells,upcoming,urgency,refreshDate}=require('../src/widgets/countdown/model');
const {empty,validateLibrary,localStore}=require('../src/widgets/countdown/store');
const {sample}=require('../src/widgets/countdown/demo');
const {widgetModel}=require('../src/widgets/countdown/select');
const {render}=require('../src/widgets/countdown/face');
const {order,sand}=require('../src/widgets/day/engine');
const {rankFill}=require('../src/components/radial');
const icons=require('../src/widgets/countdown/icons');
const ms=Date.parse;
const event=(time,extra={})=>validateEvent({id:'test',title:'Test',time:{timezone:'UTC',...time},...extra},'UTC');

test('Countdown registry, family defaults, stable IDs, bitmap rows and setup states',()=>{
  assert.deepEqual(Object.values(registry).map(s=>s.id),[['M',10],['S',8],['L',6]].flatMap(([f,n])=>
    Array.from({length:n},(_,i)=>'TC-'+f+String(i+1).padStart(2,'0'))));
  assert.equal(configure('', 'large').layout,'observatory');
  assert.equal(configure('chronicle','small').layout,'days');
  assert.equal(configure('{bad').setupError,true);
  assert.equal(configure({layout:'days',pureDisplay:true}).pureDisplay,false);
  assert.equal(Object.keys(icons).length,16);
  assert.ok(Object.values(icons).every(i=>i.rows.length===9&&i.rows.every(row=>/^[01]{9}$/.test(row))));
});

test('Countdown rounding, 100-day fixture, lifecycle, archive and count-up',()=>{
  assert.equal(formatDuration(1).minutes,1);
  assert.equal(formatDuration(1,true).minutes,0);
  assert.deepEqual(formatDuration(HOUR),{days:0,hours:1,minutes:0,total:60});
  assert.equal(formatDuration(42.35*DAY,false,'day').days,43);
  assert.equal(journeyAt(200,100,100),null);
  const fixture=sample('epoch');
  const {options,model}=widgetModel({layout:'epoch',...fixture.parameter},'medium',fixture.library,fixture.now,'UTC');
  assert.equal(model.primary.journey.progress,.5765);
  assert.equal(model.primary.remainingMs,3659040000);
  assert.deepEqual(formatDuration(model.primary.remainingMs),{days:42,hours:8,minutes:24,total:60984});
  assert.equal(urgency(model.primary,options),'none');
  const target='2027-01-01T00:00:00Z', start='2026-12-29T00:00:00Z';
  assert.throws(()=>event({target,start:target}),/START/);
  assert.throws(()=>event({target:'2026-02-29T12:00:00Z'}),/DATE/);
  const base=event({target,start});
  assert.equal(normalize(base,ms(start)-1).status,'not-started');
  assert.equal(normalize(base,ms(target)-1).remainingMs,1);
  assert.equal(normalize(base,ms(target)).status,'reached');
  assert.equal(normalize(base,ms(target)+60000).status,'completed');
  assert.equal(normalize(event({target},{completion:{behavior:'archive'}}),ms(target)+MINUTE).status,'archived');
  assert.equal(normalize(event({target},{completion:{behavior:'count-up'}}),ms(target)+MINUTE).status,'count-up');
  assert.equal(normalize(event({target},{mode:'count-up'}),ms(target)-1).status,'not-started');
  assert.equal(normalize(event({target}),ms(target)-1).journey,null);
  assert.equal(urgency(normalize(base,ms(target)-24*HOUR),configure('deadline')),'critical');
  assert.equal(urgency(normalize(base,ms(target)-48*HOUR),configure('deadline')),'approaching');
});

test('Countdown civil dates, Gregorian limits, cross-year and DST 23/25-hour days',()=>{
  assert.equal(parseCivil('1900-02-29'),null);
  assert.ok(Number.isFinite(parseCivil('2000-02-29')));
  assert.equal(parseCivil('0001-01-01'),-62135596800000);
  for(const [start,target,hours] of [['2026-03-08','2026-03-09',23],['2026-11-01','2026-11-02',25],['2026-12-31','2027-01-01',24]]){
    const value=event({kind:'calendar-date',timezone:'America/New_York',calendarStart:start,calendarTarget:target});
    const clock=zoneClock('America/New_York'),now=clock.resolve(parseCivil(start));
    const m=normalize(value,now);
    assert.equal(m.remainingMs/HOUR,hours);
    assert.equal(m.calendarDaysRemaining,1);
    assert.equal(normalize(value,m.targetMs+12*HOUR).status,'reached');
    assert.equal(normalize(value,m.boundary).status,'completed');
  }
  const value=event({kind:'calendar-date',timezone:'Pacific/Apia',calendarTarget:'2011-12-30'});
  const old=normalize(value,ms('2011-12-29T15:00Z'));
  assert.equal(old.calendarDaysRemaining,1);
  assert.equal(normalize(value,old.targetMs).status,'completed');
});

test('Countdown recurrence keeps the original anchor and applies month, leap and DST policies',()=>{
  const monthly=event({target:'2026-01-31T09:00'},{recurrence:{type:'monthly'}});
  assert.equal(normalize(monthly,ms('2026-02-10')).targetMs,ms('2026-02-28T09:00Z'));
  assert.equal(normalize(monthly,ms('2026-03-10')).targetMs,ms('2026-03-31T09:00Z'));
  const skip=event({target:'2026-01-31T09:00'},{recurrence:{type:'monthly',missingMonthDay:'skip'}});
  assert.equal(normalize(skip,ms('2026-02-10')).targetMs,ms('2026-03-31T09:00Z'));
  for(const [policy,date] of [['february-28','2025-02-28'],['march-1','2025-03-01'],['leap-years-only','2028-02-29']]){
    const value=event({target:'2024-02-29T09:00'},{recurrence:{type:'annual',leapDayPolicy:policy}});
    assert.equal(normalize(value,ms('2025-01-01')).targetMs,ms(date+'T09:00Z'));
  }
  const zone='America/New_York';
  const weekly=type=>event({target:'2026-03-01T02:30',timezone:zone},{recurrence:{type:'weekly',nonexistentTime:type}});
  assert.equal(normalize(weekly('shift-forward'),ms('2026-03-07')).targetMs,ms('2026-03-08T07:30Z'));
  assert.equal(normalize(weekly('reject'),ms('2026-03-07')).targetMs,ms('2026-03-15T06:30Z'));
  const fold=type=>event({target:'2026-10-25T01:30',timezone:zone},{recurrence:{type:'weekly',ambiguousTime:type}});
  assert.equal(normalize(fold('earlier'),ms('2026-10-31')).targetMs,ms('2026-11-01T05:30Z'));
  assert.equal(normalize(fold('later'),ms('2026-10-31')).targetMs,ms('2026-11-01T06:30Z'));
  const fixed=event({target:'2026-03-07T08:00',timezone:zone},{recurrence:{type:'custom-interval',journeyStartPolicy:'previous-occurrence'}});
  const m=normalize(fixed,ms('2026-03-07T16:00Z'));
  assert.equal(m.targetMs,ms('2026-03-08T13:00Z'));
  assert.equal(m.journey.durationMs,DAY);
  const following=event({target:'2026-12-01T10:00',timezone:zone,followDeviceTimezone:true});
  assert.equal(normalize(following,ms('2026-11-30'),'UTC').targetMs,ms('2026-12-01T10:00Z'));
  assert.equal(civilOccurrence(parseCivil('2026-01-01T12:00'),1,{type:'weekly',interval:1}),parseCivil('2026-01-08T12:00'));
});

test('Countdown grouping, instances, manual milestones and refresh request boundaries',()=>{
  const d=sample('observatory');
  const opts={layout:'observatory',...d.parameter};
  const model=widgetModel(opts,'large',d.library,d.now,'UTC').model;
  assert.equal(model.primary.id,'launch-day');
  assert.deepEqual(model.dashboard.map(e=>e.id),['birthday','vacation','graduation']);
  assert.deepEqual(upcoming(model.next,d.now,1).map(e=>e.id),['birthday']);
  const chronicle=widgetModel({layout:'chronicle',...d.parameter},'large',d.library,d.now,'UTC').model;
  assert.equal(chronicle.history.length+chronicle.future.length,5);
  assert.equal(model.primary.event.milestones[1].state,'active');
  assert.equal(widgetModel({...opts,eventId:'bad'},'large',d.library,d.now,'UTC').options.setupError,true);
  d.library.instances.push({id:'home',layout:'days',eventId:'launch-day',appearance:{palette:'lavender'}});
  assert.equal(widgetModel({instanceId:'home',appearance:{palette:'amber'}},'small',d.library,d.now,'UTC').options.palette,'amber');
  const t=ms('2026-12-07T12:00Z'), value=event({target:new Date(t).toISOString()});
  for(const [delta,interval] of [[40*DAY,60],[5*DAY,30],[5*HOUR,5],[5*MINUTE,1],[10,0]]){
    const n=t-delta,m=normalize(value,n);
    assert.equal(+refreshDate(n,[m],configure('days')),interval?n+interval*MINUTE:t);
  }
});

test('Countdown calendar granularity, traversal and conserved digital sand',()=>{
  const expected={0:'BOUNDARY DATES',42:'BOUNDARY DATES',43:'COMPACT DAYS',90:'COMPACT DAYS',91:'WEEK GROUPS',
    365:'WEEK GROUPS',366:'MONTH GROUPS',8000:'YEAR GROUPS'};
  for(const [days,label] of Object.entries(expected)){
    const result=calendarCells({today:20000,targetDay:20000+Number(days)},1);
    assert.equal(result.label,label);
    assert.equal(result.cells.filter(cell=>cell.target).length,1);
    assert.equal(result.cells.filter(cell=>cell.today).length,1);
    assert.ok(result.cells.length<=91);
  }
  for(const p of [0,.25,.5,.5765,.75,1]){
    assert.ok(Math.abs([...sand(p).upper,...sand(p).lower].reduce((s,c)=>s+c.fill,0)-35)<1e-9);
    for(const t of traversal){
      const all=order(20,5,t);
      assert.equal(new Set(all.map(c=>c.x+','+c.y)).size,100);
      assert.ok(Math.abs(all.reduce((s,_,i)=>s+rankFill(p,100,i),0)-100*p)<1e-9);
    }
  }
});

function memory(){
  const paths=new Map();
  return {paths, documentsDirectory:()=>'/docs',joinPath:(a,b)=>a+'/'+b,
    fileExists:key=>paths.has(key),createDirectory:key=>paths.set(key,null),
    listContents:key=>[...paths.keys()].filter(p=>p.startsWith(key+'/')).map(p=>p.slice(key.length+1)),
    readString:key=>paths.get(key),writeString:(key,value)=>paths.set(key,value),
    move:(source,dest)=>{paths.set(dest,paths.get(source));paths.delete(source);},remove:key=>paths.delete(key)};
}
test('Countdown local store validates writes, rejects stale updates, and recovers a previous snapshot',()=>{
  const fm=memory(),store=localStore(fm,'UTC');
  assert.deepEqual(store.read(),{library:empty(),version:null});
  const d=sample('epoch');
  const first=store.write(d.library,null);
  const second=store.write({...d.library,events:[]},first);
  assert.equal(store.read().version,second);
  assert.throws(()=>store.write(d.library,first),/changed/);
  assert.throws(()=>validateLibrary({...d.library,events:[d.library.events[0],d.library.events[0]]},'UTC'),/Duplicate/);
  const latest=[...fm.paths.keys()].find(p=>p.endsWith(second));
  fm.paths.set(latest,'broken');
  assert.equal(store.read().version,first);
  assert.ok(store.read().library.events.length>0);
});

test('Countdown renders all 576 fixed appearances and alternate artwork without layout overflow',()=>{
  for(const [layout,spec] of Object.entries(registry)){
    const d=sample(layout);
    for(const palette of Object.keys(editions))for(const preset of Object.keys(presets)){
      const {options,model}=widgetModel({layout,palette,preset,...d.parameter},spec.family,d.library,d.now,'UTC');
      const [w,h]=options.referenceSize;
      for(const [width,height,scale] of [[w,h,3],[Math.round(w*.85),Math.round(h*.85),2]]){
        const face=render(options,model,width,height,scale);
        assert.ok(face.length>3,layout);
        for(const cmd of face)assert.ok(cmd.w>0&&cmd.h>0&&cmd.x>=0&&cmd.y>=0&&cmd.x+cmd.w<=width+.01&&cmd.y+cmd.h<=height+.01,
          layout+' '+JSON.stringify(cmd));
      }
    }
    if(spec.supportsPureDisplay){
      const {options,model}=widgetModel({layout,pureDisplay:true,...d.parameter},spec.family,d.library,d.now,'UTC');
      assert.ok(!render(options,model,...options.referenceSize).some(c=>c.type==='text'),layout);
    }
  }
});

test('Countdown standalone runs all 24 native Retina widget paths without network or location',async()=>{
  const source=readFileSync(join(__dirname,'../dist/Tilo-Countdown.js'),'utf8');
  for(const [layout,{family,live=false}] of [...Object.entries(registry),['epoch',{family:'medium',live:true}]]){
    let widget,finished=false;
    const d=sample(layout);
    const fm=memory();
    if(live)localStore(fm,'UTC').write(d.library,null);
    const labels=[];
    class Widget{
      setPadding(){} addSpacer(){}
      addImage(img){this.img=img;return{applyFittingContentMode(){},centerAlignImage(){}};}
    }
    await runInNewContext('(async()=>{\n'+source+'\n})()',{
      config:{runsInWidget:true,widgetFamily:family},args:{widgetParameter:JSON.stringify(live?{layout,...d.parameter}:{layout,demo:true})},
      Device:{screenSize:()=>({width:390,height:844}),screenScale:()=>3},FileManager:{local:()=>fm},
      Request:class{constructor(){throw Error('unexpected network request');}},
      Location:{current(){throw Error('unexpected location access');}},
      Script:{setWidget:value=>{widget=value;},complete:()=>{finished=true;}},
      ListWidget:Widget,Size:class{},Color:class{},Rect:class{},Path:class{addRoundedRect(){}},
      Font:{systemFont(){},regularMonospacedSystemFont(){}},DrawContext:class{
        setFillColor(){} fillRect(){} addPath(){} fillPath(){} setFont(){} setTextColor(){}
        setTextAlignedLeft(){} setTextAlignedCenter(){} setTextAlignedRight(){} drawTextInRect(value){labels.push(value);}
        getImage(){return {retina:this.respectScreenScale,opaque:this.opaque};}
      },
    });
    assert.ok(finished&&widget.img.retina&&widget.img.opaque&&widget.refreshAfterDate);
    assert.ok(!labels.includes('SETUP')&&!labels.includes('DATE'));
    if(live)assert.ok(!labels.includes('DEMO'));
  }
});
