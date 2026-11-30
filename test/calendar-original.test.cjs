const { test }=require('node:test');
const assert=require('node:assert/strict');
const { readFileSync }=require('node:fs');
const { join }=require('node:path');
const { runInNewContext }=require('node:vm');
const { configure,layouts,reference,editions,presets }=require('../src/widgets/calendar/config');
const { clock,modelFor,refreshDate,monthGrid,occupied,chooseEvent,placeTracks,day,minute }=require('../src/widgets/calendar/engine');
const { fetchCalendar,normalizeEvents }=require('../src/widgets/calendar/provider');
const { render }=require('../src/widgets/calendar/face');
const { demo }=require('../src/widgets/calendar/demo');
const { icons }=require('../src/widgets/calendar/icons');
const config=(extra={})=>configure({timezone:'Asia/Kolkata',locale:'en-GB',selectionMode:'all',...extra});
const sample=Date.parse('2026-11-29T12:45:00Z');
const range=(start,end,extra={})=>({start,end,...extra});

test('registry, options and exact bitmap dimensions',()=>{
  assert.equal(Object.keys(layouts).length,18);
  for(const family of Object.keys(reference))assert.equal(Object.values(layouts).filter(x=>x.family===family).length,6);
  assert.equal(Object.keys(icons).length,9);
  assert.ok(Object.values(icons).every(rows=>rows.length===9&&rows.every(row=>/^[01]{9}$/.test(row))));
  assert.equal(configure('planner','small').layout,'date');
  assert.equal(configure('next','medium').layout,'signature');
  assert.equal(configure('invalid','large').layout,'command');
  assert.equal(configure('rhythm').weekStart,'monday');
  assert.equal(configure({layout:'date',selectionMode:'all'}).selectionMode,'none');
  assert.equal(configure({layout:'planner',selectionMode:'all',eventDetails:'date-only'}).selectionMode,'none');
  assert.equal(configure({layout:'planner',schedule:{startHour:23}}).endHour,24);
  assert.equal(configure({layout:'agenda',events:{selectionMode:'all'},privacy:{eventDetails:'hidden'}}).eventDetails,'hidden');
});

test('month rows, Gregorian month lengths, leading offsets, progress and ISO rollover',()=>{
  const months=[[2026,2,28],[2028,2,29],[2026,4,30],[2026,5,31],[2100,2,28],[2400,2,29]];
  const rows=new Set();
  for(const [y,m,len] of months)for(const weekStart of ['sunday','monday']){
    const g=monthGrid(Date.UTC(y,m-1,1),weekStart);
    assert.equal(g.length,len);
    assert.equal(g.cells.filter(c=>c.inside).length,len);
    assert.equal(g.cells.find(c=>c.inside).column,(new Date(Date.UTC(y,m-1,1)).getUTCDay()+(weekStart==='monday'?6:0))%7);
    rows.add(g.rows);
  }
  assert.deepEqual([...rows].sort(),[4,5,6]);
  const opts=config({layout:'mosaic'}),c=clock(opts);
  const data=modelFor(sample,c,opts,demo(sample,c,opts),layouts.mosaic);
  assert.equal(data.progress,29/30);
  assert.equal(data.cal.isoWeek,48);
  const continuous={...opts,progressMode:'continuous'};
  assert.ok(modelFor(sample,c,continuous,{status:'disabled'},layouts.mosaic).progress<data.progress);
  const a=modelFor(Date.parse('2021-01-01T05:00Z'),c,opts,{status:'disabled'},layouts.mosaic);
  assert.deepEqual([a.cal.isoWeek,a.cal.isoYear],[53,2020]);
});

test('DST normalization keeps 24 labels, correctly accounts for skipped and repeated local hours',()=>{
  const o=config({timezone:'America/New_York',layout:'rhythm'});
  const c=clock(o);
  const spring=Date.UTC(2026,2,8),autumn=Date.UTC(2026,10,1);
  const short=c.gridRange(spring,0,24,60);
  const long=c.gridRange(autumn,0,24,60);
  assert.equal(short.slots.length,24);
  assert.equal(short.slots[2].minutes,0);
  assert.equal(short.slots.reduce((a,b)=>a+b.minutes,0),23*60);
  assert.equal(long.slots[1].minutes,120);
  assert.equal(long.slots.reduce((a,b)=>a+b.minutes,0),25*60);
  const halves=c.gridRange(autumn,0,24,30);
  assert.equal(halves.slots[2].minutes,60);
  assert.equal(halves.slots[2].spans.length,2);
  assert.equal(new Date(c.instant(spring+day)).toISOString(),'2026-03-09T04:00:00.000Z');
  assert.equal(clock({...o,timezone:'Not/AZone'}).fallback,true);
});

test('overlap merging, clipping, ongoing priority and track overflow preserve actual intervals',()=>{
  const o=config({layout:'timeline'});
  const t=0;
  const events=[range(10,70),range(60,130),range(65,80),range(180,200),range(0,20,{free:true}),range(0,330,{allDay:true})]
    .map(e=>({...e,start:e.start*minute,end:e.end*minute}));
  assert.equal(occupied(events,t,100*minute,o),90);
  assert.equal(occupied(events,t,240*minute,o),140);
  assert.equal(occupied(events,t,240*minute,{...o,excludeAllDayFromOccupancy:false}),240);
  const overlap=placeTracks(events.filter(e=>!e.free),20*minute,140*minute,2);
  assert.equal(overlap.overflow,1);
  assert.equal(overlap.blocks[0].from,20*minute);
  assert.ok(overlap.blocks[0].overlap);
  const sorted=events.filter(e=>!e.free);
  assert.equal(chooseEvent(sorted,62*minute,230*minute,true).state,'ongoing');
  assert.equal(chooseEvent(sorted,62*minute,230*minute,false).event.start,65*minute);
  assert.equal(chooseEvent(sorted,210*minute,230*minute,true).state,'clear');
});

test('no access, empty selections, denied access and zero events stay distinct',async()=>{
  let reads=0, queries=0;
  const native={
    calendars:async()=>{reads++;return [{identifier:'work'},{identifier:'private'}];},
    between:async (_,__,chosen)=>{queries++;assert.deepEqual(chosen.map(x=>x.identifier),['work']);return [];},
  };
  const c=clock(config());
  const get=options=>fetchCalendar(sample,c,options,native,layouts[options.layout]);
  assert.equal((await get(config({layout:'date'}))).status,'disabled');
  assert.equal((await get(config({layout:'agenda',selectionMode:'selected'}))).status,'no-selection');
  assert.equal((await get(config({layout:'agenda',eventDetails:'date-only'}))).status,'disabled');
  assert.equal(reads,0);
  assert.equal((await get(config({layout:'agenda',selectionMode:'selected',selectedCalendarIds:['gone']}))).status,'no-selection');
  assert.equal(queries,0);
  assert.deepEqual(await get(config({layout:'agenda',selectionMode:'selected',selectedCalendarIds:['work']})),{status:'available',events:[],rejected:0});
  native.calendars=async()=>{throw Error('permission denied');};
  assert.equal((await get(config({layout:'agenda'}))).status,'permission');
});

test('deduplicates recurring occurrences, masks titles before access, and preserves multi-day events',()=>{
  const c=clock(config()),local=c.civil(c.parts(sample)),lo=c.instant(local-day),hi=c.instant(local+2*day);
  const first={identifier:'series',startDate:new Date(lo+100),endDate:new Date(lo+day),
    calendar:{identifier:'work',color:{hex:'C7B5FF'}},location:'never-read',notes:'never-read',get title(){throw Error('title getter');}};
  const second={...Object.fromEntries(Object.entries(Object.getOwnPropertyDescriptors(first)).filter(([key])=>key!=='title').map(([key,d])=>[key,d.value])),
    startDate:new Date(lo+day),endDate:new Date(lo+day+1000),title:'Personal appointment'};
  const o=config({layout:'agenda',eventDetails:'busy',eventColorMode:'native'});
  const masked=normalizeEvents([first,first,second],lo,hi,o);
  assert.equal(masked.events.length,2);
  assert.equal(masked.rejected,0);
  assert.equal(masked.events[0].color,'#C7B5FF');
  assert.ok(masked.events.every(e=>e.title==='Busy'&&!('notes' in e)&&!('location' in e)));
  assert.equal(normalizeEvents([second],lo,hi,{...o,eventDetails:'hidden'}).events[0].title,'••••');
  assert.equal(normalizeEvents([second],lo,hi,{...o,eventDetails:'full'}).events[0].title,'Personal appointment');
  const all={...second,isAllDay:true,identifier:'all',startDate:new Date(lo),endDate:new Date(hi)};
  assert.equal(normalizeEvents([all],lo,hi,{...o,includeAllDay:false}).events.length,0);
  const m=modelFor(sample,c,{...o,layout:'weekline'},normalizeSource([all],lo,hi,o),layouts.weekline);
  assert.equal(m.weekCount,1);
  assert.equal(m.current.occupied,0);
  assert.equal(normalizeEvents([{startDate:'oops',endDate:17}],lo,hi,o).rejected,1);
});
function normalizeSource(raw,lo,hi,o){return {status:'available',...normalizeEvents(raw,lo,hi,o)};}

test('next refresh considers midnight, event boundaries and layout interval',()=>{
  const o=config({layout:'next'}),c=clock(o);
  const m=modelFor(sample,c,o,demo(sample,c,o),layouts.next);
  assert.equal(m.period,45);
  assert.equal(+refreshDate(sample,c,m,true),sample+minute);
  const noEvents=config({layout:'date'}), cd=clock(noEvents);
  const date=modelFor(sample,cd,noEvents,{status:'disabled'},layouts.date);
  assert.equal(new Date(refreshDate(sample,cd,date,false)).toISOString(),'2026-11-29T18:30:00.000Z');
  const agenda=config({layout:'agenda'}), ca=clock(agenda);
  const data=modelFor(sample,ca,agenda,{status:'available',events:[range(sample+4000,sample+20000,{key:'x'})]},layouts.agenda);
  assert.equal(+refreshDate(sample,ca,data,true),sample+4000);
});

test('all 432 appearance combinations render in bounds in all families, including smaller screens',()=>{
  for(const [layout,spec] of Object.entries(layouts)){
    const a=config({layout,completedEvents:'show',eventDetails:'full',showWeekNumbers:true});
    const c=clock(a),m=modelFor(sample,c,a,demo(sample,c,a),spec);
    const [w,h]=reference[spec.family];
    for(const palette of Object.keys(editions))for(const preset of Object.keys(presets)){
      const o=config({layout,palette,preset,completedEvents:'show',eventDetails:'full',showWeekNumbers:true});
      for(const [width,height,density] of [[w,h,3],[Math.round(w*0.89),Math.round(h*0.89),2]]){
        const face=render(o,m,width,height,density);
        assert.ok(face.length>3,layout);
        for(const item of face)assert.ok(item.w>0&&item.h>0&&item.x>=0&&item.y>=0&&item.x+item.w<=width+0.01&&
          item.y+item.h<=height+0.01,layout+' '+JSON.stringify(item));
      }
    }
  }
});

test('the standalone creates all native faces without network or calendar reads in demo mode',async()=>{
  const source=readFileSync(join(__dirname,'../dist/Tilo-Calendar.js'),'utf8');
  for(const [layout,{family}] of Object.entries(layouts)){
    let widget,finished=false;
    class Widget{setPadding(){} addSpacer(){} addImage(img){this.img=img;return{applyFittingContentMode(){},centerAlignImage(){}};}}
    await runInNewContext('(async()=>{\n'+source+'\n})()',{
      config:{runsInWidget:true,widgetFamily:family},args:{widgetParameter:JSON.stringify({layout,demo:true})},
      Keychain:{contains:()=>false},Device:{locale:()=> 'en-GB',screenSize:()=>({width:390,height:844}),screenScale:()=>3},
      Calendar:{forEvents(){throw Error('unexpected read');}},CalendarEvent:{between(){throw Error('unexpected read');}},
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
