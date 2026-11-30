const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const {configure,publicParameter,registry,editions,presets,traversal}=require('../src/widgets/life/config');
const {validateProfile,dateIndex,isoDay,normalize,anniversary,monthBoundary,weekRow,horizonFor,groupMilestones,
  intervalState,intervalIndex,timelineRows,refreshDate}=require('../src/widgets/life/model');
const {calendarGeometry,useGrouped}=require('../src/widgets/life/calendar');
const {localStore,validateLibrary,resolveParameter,empty}=require('../src/widgets/life/store');
const {sample}=require('../src/widgets/life/demo');
const {render}=require('../src/widgets/life/face');
const {DAY,HOUR,civilParts,parseCivil}=require('../src/widgets/countdown/time');
const {rankFill}=require('../src/components/radial');
const {order}=require('../src/widgets/day/engine');
const icons=require('../src/widgets/life/icons');

const fixture=sample();
const reference=normalize(fixture.profile,fixture.now);
const profile=(date,extra={})=>validateProfile({id:'example',birth:{date,timezone:'UTC'},...extra},'UTC');
const utc=date=>Date.parse(date+'T12:00:00Z');
const at=date=>dateIndex(date);

test('Life registry has 30 stable IDs, 13 pure modes, 16 bitmaps and family defaults',()=>{
  for(const [initial,family,n] of [['S','small',10],['M','medium',12],['L','large',8]]){
    assert.deepEqual(Object.values(registry).filter(r=>r.family===family).map(r=>r.id),
      Array.from({length:n},(_,i)=>'TL-'+initial+String(i+1).padStart(2,'0')));
  }
  assert.equal(Object.values(registry).filter(spec=>spec.pureDisplay).length,13);
  assert.equal(Object.keys(icons).length,16);
  assert.ok(Object.values(icons).every(rows=>rows.length===9&&rows.every(row=>/^[01]{9}$/.test(row))));
  assert.equal(configure('months','small').layout,'age');
  assert.equal(configure('', 'medium').layout,'existence');
  assert.equal(configure('', 'large').layout,'atlas');
  assert.equal(configure('{', 'small').setupError,true);
  assert.equal(configure().showHorizonPercentage,false);
});

test('Life matches the complete reference profile and strictly future next birthday',()=>{
  const m=reference;
  assert.deepEqual([m.completedAge,m.chapter,m.completedMonths,m.civilDays,m.continuousWeeks,m.extraDays],[24,25,288,8766,1252,2]);
  assert.equal(m.horizonDate,'2092-11-30');
  assert.equal(m.horizonDays,32873);
  assert.ok(Math.abs(m.horizonProgress-.2666626106531196)<1e-12);
  assert.equal(m.birthdayToday,true);
  assert.equal(m.nextBirthday,'2027-11-30');
  assert.equal(m.daysUntilNextBirthday,365);
  assert.equal(m.birthdayCycleProgress,0);
  const c=normalize(profile('2026-11-30'),utc('2026-11-30'));
  assert.equal(c.completedAge,0);assert.equal(c.chapter,1);assert.equal(c.civilDays,0);
  assert.equal(normalize(profile('2026-12-01'),utc('2026-11-30')).status,'invalid');
  assert.equal(normalize(null,utc('2026-11-30')).status,'setup');
});

test('Life civil dates preserve month ends, leap-day policy, DST and profile timezone',()=>{
  assert.equal(at('0001-01-01'),-719162);
  assert.equal(at('0099-12-31')-at('0099-12-30'),1);
  assert.equal(at('1900-02-29'),null);
  assert.ok(Number.isFinite(at('2000-02-29')));
  const jan=civilParts(parseCivil('2024-01-31'));
  assert.equal(isoDay(monthBoundary(jan,1,'february-28')),'2024-02-29');
  assert.equal(isoDay(monthBoundary(jan,2,'february-28')),'2024-03-31');
  const leap=civilParts(parseCivil('2000-02-29'));
  assert.equal(anniversary(leap,2026,'march-1'),monthBoundary(leap,26*12,'march-1'));
  for(const [policy,date] of [['february-28','2026-02-28'],['march-1','2026-03-01']]){
    const p=profile('2000-02-29',{anniversaries:{leapDayPolicy:policy}});
    const birth=utc(date);
    assert.equal(normalize(p,birth-DAY).completedAge,25);
    const n=normalize(p,birth);
    assert.equal(n.completedAge,26);assert.equal(n.completedMonths,312);assert.equal(n.birthdayToday,true);
    assert.equal(normalize(p,birth+DAY).birthdayToday,false);
  }
  const eastern=date=>profile(date,{birth:{date,timezone:'America/New_York'}});
  const spring=normalize(eastern('2026-03-08'),Date.parse('2026-03-09T04:00:00Z'));
  const fall=normalize(eastern('2026-11-01'),Date.parse('2026-11-02T05:00:00Z'));
  assert.equal(spring.civilDays,1);assert.equal(fall.civilDays,1);
  const same=Date.parse('2026-12-01T02:00:00Z');
  assert.equal(normalize(eastern('2025-12-01'),same).completedAge,0);
  assert.equal(normalize(profile('2025-12-01'),same).completedAge,1);
  assert.equal(at('2027-01-01')-at('2026-12-31'),1);
  assert.throws(()=>profile('2026-02-29'),/birth date/);
  assert.throws(()=>profile('2026-01-01',{birth:{date:'2026-01-01',timezone:'bad/zone'}}),/timezone/);
});

test('Life keeps horizons optional, confirms Century separately and never caps actual age',()=>{
  const no=normalize(profile('2002-11-30'),fixture.now);
  assert.equal(no.horizonProgress,null);
  const age=normalize(profile('1900-01-01',{visualization:{horizonYears:90}}),utc('2026-01-01'));
  assert.equal(age.horizonProgress,1);
  assert.equal(age.completedAge,126);
  const equal=normalize(profile('1936-01-01',{visualization:{horizonYears:90}}),utc('2026-01-01'));
  assert.equal(equal.horizonProgress,1);assert.equal(equal.completedAge,90);
  assert.equal(horizonFor(age,100).years,100);
  assert.throws(()=>profile('2002-11-30',{visualization:{horizonYears:151}}),/1 to 150/);
  const labels=(layout,m,overrides={})=>{
    const o=configure({layout,...overrides});
    return render(o,m,...o.referenceSize).filter(cmd=>cmd.type==='text').map(cmd=>cmd.text);
  };
  assert.ok(labels('age',no).includes('YEARS LIVED'));
  assert.ok(labels('existence',no).includes('CURRENT YEAR'));
  assert.ok(labels('years',no).includes('CHOOSE HORIZON'));
  assert.ok(labels('century',no,{centuryConfirmed:true,horizonYears:100}).includes('CONFIRM 100 YEARS IN SETUP'));
  assert.ok(labels('century',reference).includes('24 / 100 YEARS'));
  assert.ok(labels('birthday',reference).includes('TODAY'));
  assert.ok(labels('orbit',reference).includes('24 / 90'));
  assert.ok(labels('orbit',reference,{showHorizonPercentage:true}).includes('26.67%'));
});

test('Life interval geometry conserves exact dates and keeps literal weeks separate',()=>{
  const cal=calendarGeometry(reference,reference.horizon);
  assert.equal(cal.years.length,90);assert.equal(cal.months.length,1080);
  assert.equal(cal.weeks.length,90);assert.ok(cal.weeks.every(row=>row.length===53));
  assert.equal(cal.years.filter(i=>intervalState(i,reference.today)==='complete').length,24);
  assert.equal(intervalIndex(cal.years,reference.today),24);
  assert.equal(intervalIndex(cal.months,reference.today),288);
  assert.equal(cal.years.at(-1).end,reference.horizon.end);
  for(const row of [weekRow(reference.birth,0,reference.policy),weekRow(reference.birth,1,reference.policy)]){
    assert.equal(row.length,53);
    assert.ok(row.slice(0,52).every(i=>i.end-i.start===7));
    assert.ok([1,2].includes(row[52].end-row[52].start));
    assert.ok(row.every((i,n)=>n===0||row[n-1].end===i.start));
  }
  const continuous={...fixture.profile,visualization:{...fixture.profile.visualization,weekMode:'continuous'}};
  const data=calendarGeometry(normalize(continuous,fixture.now),reference.horizon);
  assert.equal(data.weeks.flat().length,Math.ceil(reference.horizonDays/7));
  assert.equal(data.weeks.at(-1).at(-1).end,reference.horizon.end);
  assert.ok(useGrouped({w:298,h:250,cols:53,rows:150,density:2,scale:.8,forced:false}));
  assert.ok(!useGrouped({w:298,h:250,cols:53,rows:90,density:3,scale:1,forced:false}));
  for(const traversalMode of traversal){
    assert.equal(new Set(order(10,10,traversalMode).map(c=>c.x+','+c.y)).size,100);
  }
  assert.equal(rankFill(.25,100,24),1);assert.equal(rankFill(.25,100,25),0);
  assert.ok(Math.abs(rankFill(reference.horizonProgress,100,26)-.66626106531196)<1e-10);
});

test('Life milestone overlays group collisions, retain source dates and preserve manual achievement',()=>{
  const p=profile('2000-01-01',{milestones:[
    {id:'a',title:'One',date:'2026-02-01',achievement:'not-achieved'},
    {id:'b',title:'Two',date:'2026-02-02'},
    {id:'c',title:'Three',date:'2026-03-02',visible:false},
    {id:'d',title:'Future',date:'2026-03-29',achievement:'achieved'},
  ],visualization:{horizonYears:90}});
  const m=normalize(p,utc('2026-03-01'));
  const cells=calendarGeometry(m,m.horizon).months;
  const g=groupMilestones(m.milestones,day=>intervalIndex(cells,day));
  assert.deepEqual([...g.values()][0].map(x=>x.date),['2026-02-01','2026-02-02']);
  assert.deepEqual(m.milestones.map(x=>[x.phase,x.achievement]),[['memory','not-achieved'],['memory','unspecified'],['future','achieved']]);
  assert.equal(timelineRows(m,6,true).filter(x=>x.id==='today').length,1);
  assert.equal(+refreshDate(utc('2026-03-01'),m),utc('2026-03-01')+HOUR);
  const midnight=Date.parse('2026-12-01T00:00:00Z');
  assert.equal(+refreshDate(midnight-1000,normalize(p,midnight-1000)),midnight);
});

function memory(){
  const paths=new Map();
  return {paths,documentsDirectory:()=>'/docs',joinPath:(a,b)=>a+'/'+b,fileExists:p=>paths.has(p),
    createDirectory:p=>{for(let i=1;i<=p.split('/').length;i++)paths.set(p.split('/').slice(0,i).join('/'),null);},
    listContents:p=>[...paths.keys()].filter(x=>x.startsWith(p+'/')).map(x=>x.slice(p.length+1)),
    readString:p=>paths.get(p),writeString:(p,v)=>paths.set(p,v),
    move:(a,b)=>{paths.set(b,paths.get(a));paths.delete(a);},
    remove:p=>{for(const key of paths.keys())if(key===p||key.startsWith(p+'/'))paths.delete(key);}};
}
test('Life recovers, migrates and deletes local snapshots, and export excludes profile data',()=>{
  const fm=memory(),store=localStore(fm,'UTC');
  assert.equal(store.read().library.profile,null);
  const p={...fixture.profile,personalMessage:'private message'};
  const i={id:'my-life',profileId:p.id,layout:'age',appearance:{palette:'lavender',personalMessage:'excluded'}};
  const first=store.write({...empty(),profile:p,instances:[i]},null);
  const lib=store.read().library;
  const second=store.write({...lib,profile:{...p,personalMessage:'Updated'}},first);
  assert.throws(()=>store.write(lib,first),/changed/);
  assert.equal(store.read().library.profile.personalMessage,'Updated');
  const raw=[...fm.paths.keys()].find(path=>path.endsWith(second));
  fm.paths.set(raw,'not JSON');
  assert.equal(store.read().version,first);
  const merged=resolveParameter({instanceId:i.id,appearance:{palette:'ice-blue'}},lib);
  assert.equal(configure(merged).palette,'ice-blue');
  const exported=JSON.stringify(publicParameter({...p,layout:'age',horizonYears:90,personalMessage:'private message'}));
  assert.ok(!exported.includes('private message')&&!exported.includes(p.birth.date)&&!exported.includes('horizonYears'));
  assert.equal(validateLibrary({schemaVersion:0,birthDate:'2002-11-30'},'UTC').profile.birth.date,'2002-11-30');
  assert.equal(validateLibrary(p,'UTC').profile.id,p.id);
  store.remove(first);
  assert.equal(store.read().library.profile,null);
  assert.ok(![...fm.paths.keys()].some(path=>path.startsWith('/docs/Tilo/Life')));
});

test('Life renders every fixed combination and 13 pure modes at reference and constrained sizes',()=>{
  for(const [layout,spec] of Object.entries(registry)){
    for(const palette of Object.keys(editions))for(const preset of Object.keys(presets)){
      const o=configure({layout,palette,preset,showHorizonPercentage:true,showBirthEntry:true},spec.family,fixture.profile);
      const [w,h]=o.referenceSize;
      for(const [width,height,density] of [[w,h,3],[Math.round(w*.84),Math.round(h*.84),2]]){
        const face=render(o,reference,width,height,density);
        assert.ok(face.length>2,layout);
        for(const v of face)assert.ok(v.w>0&&v.h>0&&v.x>=0&&v.y>=0&&v.x+v.w<=width+.01&&v.y+v.h<=height+.01,layout+' '+JSON.stringify(v));
      }
    }
    if(spec.pureDisplay){
      const o=configure({layout,pureDisplay:true});
      assert.ok(!render(o,reference,...o.referenceSize).some(c=>c.type==='text'),layout);
    }
  }
  const long=sample({horizon:150,age:145,message:'Long message '.repeat(20)});
  const model=normalize(long.profile,long.now);
  const o=configure({layout:'life-calendar',densityMode:'grouped'});
  assert.ok(render(o,model,290,302).some(c=>c.type==='text'&&c.text.includes('5-YEAR GROUPS')));
  const reflection=configure({layout:'reflection',showPersonalMessage:true});
  assert.ok(render(reflection,model,290,302).some(c=>c.type==='text'&&c.text.startsWith('Long message')));
});

test('Life standalone renders all families with native Retina commands and no network',async()=>{
  const source=readFileSync(join(__dirname,'../dist/Tilo-Life.js'),'utf8');
  for(const [layout,{family,live=false}] of [...Object.entries(registry),['age',{family:'small',live:true}]]){
    let widget,finished=false;
    const fm=memory(),labels=[];
    if(live)localStore(fm,'UTC').write({...empty(),profile:fixture.profile},null);
    class Widget{
      setPadding(){} addSpacer(){}
      addImage(img){this.img=img;return{applyFittingContentMode(){},centerAlignImage(){}};}
    }
    await runInNewContext('(async()=>{\n'+source+'\n})()',{
      config:{runsInWidget:true,widgetFamily:family},args:{widgetParameter:JSON.stringify({layout,demo:!live})},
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
    assert.ok(!labels.includes('SETUP')&&!labels.includes('CHOOSE HORIZON'));
    assert.equal(labels.includes('DEMO'),!live);
  }
});

test('Life standalone setup can create a private profile, choose a horizon and preview',async()=>{
  const source=readFileSync(join(__dirname,'../dist/Tilo-Life.js'),'utf8');
  const fm=memory(),inputs=[['sheet',2],['alert',0,['2002-11-30','Asia/Kolkata']],
    ['sheet',3],['sheet',3],['sheet',0],['alert',0,['years-mini']]];
  const labels=[];
  let previewed=false,finished=false;
  class MockAlert{
    addAction(){} addCancelAction(){} addTextField(){}
    presentSheet(){const [type,result]=inputs.shift();assert.equal(type,'sheet');return result;}
    presentAlert(){const [type,result,values]=inputs.shift();assert.equal(type,'alert');this.values=values;return result;}
    textFieldValue(index){return this.values[index];}
  }
  class Widget{
    setPadding(){} addSpacer(){}
    addImage(){return{applyFittingContentMode(){},centerAlignImage(){}};}
    presentSmall(){previewed=true;}
  }
  await runInNewContext('(async()=>{\n'+source+'\n})()',{
    config:{runsInApp:true},args:{},Alert:MockAlert,FileManager:{local:()=>fm},
    Device:{screenSize:()=>({width:390,height:844}),screenScale:()=>3},
    Script:{complete:()=>{finished=true;}},ListWidget:Widget,Size:class{},Color:class{},Rect:class{},
    Path:class{addRoundedRect(){}},Font:{systemFont(){},regularMonospacedSystemFont(){}},
    DrawContext:class{
      setFillColor(){} fillRect(){} addPath(){} fillPath(){} setFont(){} setTextColor(){}
      setTextAlignedLeft(){} setTextAlignedCenter(){} setTextAlignedRight(){} drawTextInRect(value){labels.push(value);}
      getImage(){return {};}
    },
  });
  assert.ok(previewed&&finished);
  assert.equal(inputs.length,0);
  assert.ok(labels.includes('LIFE / YEARS MINI'));
  assert.equal(localStore(fm,'UTC').read().library.profile.visualization.horizonYears,90);
});
