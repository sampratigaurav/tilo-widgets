const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const { configure, layouts, palettes, presets, reference } = require('../src/widgets/github/config');
const { normalizeDays, periodFor, dates, validDate, dayList, stats, streaks, intensity, chartScale } = require('../src/widgets/github/calendar');
const { classify, fetchGitHub, viewModel } = require('../src/widgets/github/provider');
const { composition, icons, hubRegions, orbitPoints } = require('../src/widgets/github/face');
const { demo } = require('../src/widgets/github/demo');

const now = Date.parse('2026-11-29T12:00:00Z');
const today = '2026-11-29';
const day = (date,count,level='FIRST_QUARTILE') => ({date,contributionCount:count,contributionLevel:level});
const calendar = rows => ({weeks:[{contributionDays:rows}]});
const response = (body,status=200,headers={}) => ({body,status,headers});
const credential = {token:'test-only-credential',generation:'test-generation'};
const fixture = () => {
  const cache = new Map();
  const calls = [];
  return { cache,calls, read:key=>cache.get(key),write:(key,val)=>cache.set(key,val),credential:()=>credential,
    async request(req) { calls.push(req); return this.reply(req); } };
};
const publicRepo = { full_name:'octocat/project',name:'project',language:'JavaScript',private:false,stargazers_count:20,forks_count:9 };

test('the approved registry, five shades, and exact 9×9 icon dimensions', () => {
  assert.equal(Object.keys(layouts).length,13);
  assert.equal(Object.values(layouts).filter(x=>x.family === 'medium').length,7);
  assert.equal(layouts.signal.id,'TG-M08');
  assert.equal(configure('spectrum').layout,'commit');
  assert.equal(configure('atlas','medium').layout,'commit');
  assert.equal(configure('streak','large').layout,'observatory');
  assert.equal(Object.keys(icons).length,9);
  assert.ok(Object.values(icons).every(rows=>rows.length===9 && rows.every(row=>/^[01]{9}$/.test(row))));
  assert.deepEqual(palettes.white,['#1B1B1B','#414141','#777777','#B5B5B5','#FFFFFF']);
  assert.equal(configure({token:'never-export-me'}).token,undefined);
  assert.deepEqual(configure({layout:'repository-hub',repositories:['A/B','a/b','https://evil','owner/..','A/c','A/d','A/e']}).repositories,
    ['a/b','a/c','a/d']);
});

test('calendar continuity, future cells, leap years and all intensity modes', () => {
  assert.equal(validDate('2100-02-29'),false);
  assert.equal(dates('2028-01-01','2028-12-31').length,366);
  const config = configure('chronicle');
  const period = periodFor('2028-02-28',config);
  const raw = normalizeDays(calendar([day('2028-02-27',0,'NONE'),day('2028-02-28',11,'THIRD_QUARTILE'),
    day('2028-02-30',1),day('2028-02-26',2),day('2028-02-26',3)]));
  const model = dayList(period,raw);
  assert.equal(model.length,366);
  assert.equal(model.find(row=>row.date==='2028-02-26').kind,'missing');
  assert.equal(model.find(row=>row.date==='2028-02-27').count,0);
  assert.equal(model.find(row=>row.date==='2028-02-29').kind,'future');
  const active = model.find(row=>row.date==='2028-02-28');
  assert.equal(intensity(active,config),3);
  assert.equal(intensity(active,configure({intensityMode:'binary'})),4);
  assert.equal(intensity(active,configure({intensityMode:'fixed'})),4);
  assert.equal(intensity({...active,level:null},config),4);
  assert.equal(stats(model).rate,null);
  assert.equal(stats(model).total,11);
  assert.equal(chartScale([{count:1},{count:20000}]),20000);
});

test('streaks distinguish pending today, confirmed zero, missing and lower bounds', () => {
  const known = (date,count)=>({date,count,kind:'known'});
  const days = [known('2026-11-26',0),known('2026-11-27',5),known('2026-11-28',1),known(today,0)];
  assert.equal(streaks(days,today).current,2);
  assert.equal(streaks(days,today).todayStatus,'TODAY PENDING');
  assert.equal(streaks(days,today,false).current,0);
  assert.equal(streaks(days.slice(1),today).currentLower,true);
  const hole = [days[0],{date:'2026-11-27',kind:'missing'},days[2],known(today,3)];
  assert.equal(streaks(hole,today).current,2);
  assert.equal(streaks(hole,today).currentLower,true);
  assert.equal(streaks(hole,today).longestLower,true);
  assert.equal(streaks(hole.slice(0,-1),today).current,null);
});

test('public repository issue paging excludes pull requests and keeps optional failures partial', async () => {
  const io = fixture();
  io.reply = req => {
    assert.ok(!req.token);
    if (req.url.endsWith('&page=1') && req.url.includes('/issues?')) return response(
      [{number:1},{number:2,pull_request:{}}],200,{Link:'<next>; rel="next"'});
    if (req.url.endsWith('&page=2')) return response([{number:3}]);
    return response(publicRepo);
  };
  const o = configure({layout:'repository',repositories:['octocat/project']});
  const model = await fetchGitHub(o,io,now);
  assert.equal(model.repos[0].value.openIssues,2);
  assert.equal(model.repos[0].value.stars,20);
  assert.equal(io.calls.length,3);
  assert.equal((await fetchGitHub(o,io,now+1000)).repos[0].state,'cached');
  io.reply = req => req.url.includes('/issues?') ? response({message:'Forbidden'},403) : response(publicRepo);
  const partial = viewModel(await fetchGitHub(o,io,now+3600001),o);
  assert.equal(partial.repos[0].value.openIssues,null);
  assert.equal(partial.warning,'ISSUE COUNT UNAVAILABLE');
});

test('authenticated calendar caching separates generations, preserves stale date ranges and honors limits', async () => {
  const io = fixture();
  io.reply = req => {
    assert.equal(req.url,'https://api.github.com/graphql');
    assert.equal(req.token,credential.token);
    assert.ok(req.payload.variables.from < req.payload.variables.to);
    return response({data:{user:{login:'octocat',contributionsCollection:{contributionCalendar:calendar([day(today,9)])}}}});
  };
  const o = configure({username:'octocat',accountId:'local'});
  const fresh = await fetchGitHub(o,io,now);
  assert.equal(fresh.annual.value.days[0].count,9);
  assert.equal(fresh.annual.state,'fresh');
  assert.equal((await fetchGitHub(o,io,now+10*60000)).annual.state,'cached');
  io.reply = () => { throw Error('offline'); };
  const later = await fetchGitHub(o,io,now+86400000);
  const view = viewModel(later,o);
  assert.equal(later.annual.state,'stale');
  assert.equal(view.anchor,today);
  assert.equal(view.runs.todayCount,9);
  assert.equal(view.warning,'STALE SNAPSHOT');
  io.credential = () => ({...credential,generation:'replacement-generation'});
  const isolated = await fetchGitHub(o,io,now+86400000);
  assert.equal(isolated.annual.value,null);
  io.credential = () => null;
  assert.equal((await fetchGitHub(o,io,now)).annual.error,'auth');
  assert.ok(!JSON.stringify(Array.from(io.cache)).includes(credential.token));
  assert.equal(classify(response({message:'no'},403),now).kind,'permission');
  assert.equal(classify(response({},429,{'Retry-After':'120'}),now).retryAt,now+120000);
  assert.equal(classify(response({},403,{'X-RateLimit-Remaining':'0','X-RateLimit-Reset':String(now/1000+400)}),now).retryAt,now+400000);
});

test('profile modules remain available with no contribution credential; private repo data requires opt-in', async () => {
  const io = fixture();
  io.credential = () => null;
  io.reply = () => response({login:'octocat',public_repos:11,followers:42,following:6});
  const o = configure({layout:'terminal-core',username:'octocat'});
  const model = viewModel(await fetchGitHub(o,io,now),o);
  assert.equal(model.profile.followers,42);
  assert.equal(model.active.total,null);
  const r = configure({layout:'repository',repositories:['a/b'],includePrivate:true});
  assert.equal((await fetchGitHub(r,io,now)).repos[0].error,'auth');
  io.credential = () => credential;
  io.reply = () => response({data:{repository:{nameWithOwner:'a/b',name:'b',isPrivate:true,
    stargazerCount:7,forkCount:2,issues:{totalCount:3}}}});
  const repo = await fetchGitHub(r,io,now);
  assert.equal(repo.repos[0].value.visibility,'private');
  assert.equal(repo.repos[0].value.openIssues,3);
  assert.ok(Array.from(io.cache.keys()).some(key=>key.startsWith('a/default/test-generation/')));
});

test('all 312 appearance combinations render in both families and scale checks stay in bounds', () => {
  for (const [layout,{family}] of Object.entries(layouts)) {
    for (const palette of Object.keys(palettes)) for (const preset of Object.keys(presets)) {
      const o = configure({layout,palette,preset,goals:{enabled:true},periodDays:30});
      const m = viewModel(demo(o),o);
      const [w,h] = reference[family];
      for (const [width,height,scale] of [[w,h,3],[Math.round(w*0.88),Math.round(h*0.88),2]]) {
        const shapes = composition(o,m,width,height,scale);
        assert.ok(shapes.length > 10,layout);
        for (const item of shapes) assert.ok(item.x >= 0 && item.y >= 0 && item.x+item.w <= width+0.01 &&
          item.y+item.h <= height+0.01,layout+' '+JSON.stringify(item));
      }
    }
  }
  const areas = hubRegions(3);
  assert.ok(areas.every((area,i) => i === 0 || area.top > areas[i-1].bottom));
});

test('all standalone faces run through the offline demo drawing path, and live hub links are individually scoped', async () => {
  const source = readFileSync(join(__dirname,'../dist/Tilo-GitHub.js'),'utf8');
  for (const [layout,{family,live}] of [...Object.entries(layouts),['repository-hub',{family:'large',live:true}]]) {
    let widget;
    let calls = 0;
    let completed = false;
    class Widget {
      children = [];
      setPadding() {}
      addSpacer() {}
      addStack() { const child = new Widget(); this.children.push(child); return child; }
      addImage(img) { this.img = img; return {applyFittingContentMode(){},centerAlignImage(){}}; }
    }
    const cfg = {layout,demo:!live,repositories:['octocat/project','octocat/second'],showOpenIssues:false};
    await runInNewContext('(async()=>{\n'+source+'\n})()',{
      config:{widgetFamily:family,runsInWidget:true},args:{widgetParameter:JSON.stringify(cfg)},
      FileManager:{local:()=>({joinPath:(...p)=>p.join('/'),cacheDirectory:()=>'/tmp'})},
      Keychain:{contains:()=>false},
      Device:{screenSize:()=>({width:390,height:844}),screenScale:()=>3},
      Script:{setWidget:value=>{widget=value;},complete:()=>{completed=true;}},
      ListWidget:Widget,Size:class{},Color:class{},Rect:class{},Path:class{addRoundedRect(){}},
      Font:{regularMonospacedSystemFont(){}},
      DrawContext:class{
        setFillColor(){} fillRect(){} addPath(){} fillPath(){} setFont(){} setTextColor(){}
        setTextAlignedLeft(){} setTextAlignedCenter(){} setTextAlignedRight(){} drawTextInRect(){}
        getImage(){return {retina:this.respectScreenScale,opaque:this.opaque};}
      },
      Request:class {
        constructor(url) { calls++; this.url=url; }
        async loadString() {
          this.response={statusCode:200,headers:{}};
          const name=this.url.split('/').at(-1);
          return JSON.stringify({...publicRepo,name,full_name:'octocat/'+name});
        }
      },
    });
    assert.ok(completed && widget.refreshAfterDate);
    assert.equal(calls,live ? 2 : 0);
    if (layout === 'repository-hub') {
      assert.equal(widget.children.length,live ? 5 : 7);
      assert.ok(widget.children.every(child=>child.img.retina));
      assert.deepEqual(widget.children.map(child=>child.url).filter(Boolean),
        live ? ['https://github.com/octocat/project','https://github.com/octocat/second'] : []);
    } else assert.ok(widget.img.opaque && widget.img.retina);
  }
});

test('orbit days retain separate physical cores in both families after pixel snapping', () => {
  for (const count of [365,366]) for (const [radii,size] of [[[38,47,56],1.7],[[112,122,132],3.8]]) {
    for (const scale of [1.76,2,2.64,3]) {
      const p = v => Math.round(v*scale);
      const positions = orbitPoints(count,169,177,radii,size).map(({x,y,s}) =>
        [p(x-s/2),p(y-s/2),p(x+s/2),p(y+s/2)]);
      assert.equal(positions.length,count);
      for (let i=0;i<count;i++) for (let j=i+1;j<count;j++) {
        const [x,y,X,Y]=positions[i], [a,b,A,B]=positions[j];
        assert.ok(x>=A || X<=a || y>=B || Y<=b);
      }
    }
  }
});

test('native credential replacement purges just the matching account generation and blocks token redirects', async () => {
  const files = new Map();
  const secrets = new Map();
  let nextId = 0;
  let request;
  const source = readFileSync(join(__dirname,'../dist/Tilo-GitHub.js'),'utf8')
    .replace('await (function () {','(function () {').replace('.run(defaultParameter);','.scriptableIO();');
  const io = runInNewContext(source,{
    UUID:{string:()=> 'generation-'+(++nextId)},
    Keychain:{
      contains:key=>secrets.has(key), get:key=>secrets.get(key), set:(key,value)=>secrets.set(key,value),
      remove:key=>secrets.delete(key),
    },
    FileManager:{local:()=>({
      joinPath:(...parts)=>parts.join('/'),cacheDirectory:()=>'/tmp', fileExists:()=>true,
      listContents:root=>Array.from(files.keys()).filter(key=>key.startsWith(root+'/')).map(key=>key.slice(root.length+1)),
      readString:key=>files.get(key), writeString:(key,val)=>files.set(key,val), remove:key=>files.delete(key),
    })},
    Request:class{
      constructor(url){ this.url=url; request=this; }
      async loadString(){ this.response={statusCode:200}; return '{}'; }
    },
  });
  const first = 'example_documentation_token_1';
  const second = 'example_documentation_token_2';
  io.save('work',first);
  io.write('a/work/generation-1/user/calendar',{old:true});
  io.write('a/work-other/generation-1/user/calendar',{keep:true});
  io.write('public/repo/octocat/project',{keep:true});
  io.save('work',second);
  assert.equal(io.credential('work').token,second);
  assert.equal(io.credential('work').generation,'generation-2');
  assert.equal(io.read('a/work/generation-1/user/calendar'),null);
  assert.ok(io.read('a/work-other/generation-1/user/calendar').keep);
  assert.ok(io.read('public/repo/octocat/project').keep);
  assert.ok(!JSON.stringify(Array.from(files)).includes(second));
  await io.request({url:'https://api.github.com/graphql',method:'POST',payload:{query:'{}'},token:second});
  assert.equal(request.onRedirect(),null);
  io.remove('work');
  assert.equal(io.credential('work'),null);
});

test('a rejected explicit rolling window retries the default calendar without bypassing permissions', async () => {
  const io = fixture();
  io.reply = req => req.payload.variables.from
    ? response({errors:[{message:'Invalid date range'}]})
    : response({data:{user:{contributionsCollection:{contributionCalendar:calendar([day(today,9)])}}}});
  const options = configure({username:'octocat'});
  const model = await fetchGitHub(options,io,now);
  assert.equal(model.annual.value.days[0].count,9);
  assert.equal(io.calls.length,2);
  assert.deepEqual(io.calls[1].payload.variables,{login:'octocat'});
  const denied = fixture();
  denied.reply = () => response({errors:[{extensions:{code:'FORBIDDEN'}}]});
  assert.equal((await fetchGitHub(options,denied,now)).annual.error,'permission');
  assert.equal(denied.calls.length,1);
});
