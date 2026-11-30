const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');
const {definition} = require('../src/themes/original');
const {validateTheme} = require('../src/themes/contract');
const {createRegistry,registry} = require('../src/themes/registry');
const {resolveTheme} = require('../src/themes/resolver');
const slugs = require('../src/themes/layouts');
const {configure} = require('../src/widgets/clock/config');
const {clockModel} = require('../src/widgets/clock/time');
const {drawFace,matrixWidth,ringLevels} = require('../src/widgets/clock/face');
const {drawing} = require('../src/rendering/drawing');
const {fixtureDefinition,injectTheme} = require('../scripts/fixtures/theme-fixture.cjs');
const entries = require('../scripts/original-entries.cjs');

const input = fixtureDefinition(definition);
const id = input.id;
const catalog = createRegistry([input,definition]);
const reference = new Date('2026-11-29T18:34:00Z');

test('theme contract validates static maps, copies and freezes definitions, and isolates catalogs', () => {
  assert.deepEqual(registry.list().map(theme => theme.id),['original']);
  assert.deepEqual(catalog.list().map(theme => theme.id),['original',id]);
  assert.equal(resolveTheme(' '+id+' ',catalog),catalog.get(id));
  for (const bad of [null,42,[],{},'UNKNOWN','constructor','toString','__proto__',' '+id.toUpperCase()+' ']) {
    assert.equal(resolveTheme(bad,catalog).id,'original');
  }
  assert.equal(resolveTheme(id).id,'original');
  const raw = fixtureDefinition(definition);
  const fixed = validateTheme(raw);
  raw.tokens.background='#000000';
  raw.presets.night.glow=0;
  raw.components.led.custom=true;
  assert.equal(fixed.tokens.background,'#12182B');
  assert.equal(fixed.presets.night.glow,.09);
  assert.ok(Object.isFrozen(fixed.components.led) && Object.isFrozen(fixed.layouts.clock.signature));
  for (const obj of [fixed,fixed.tokens,fixed.editions,fixed.presets,fixed.presets.night,fixed.typography,fixed.layouts,
    fixed.layouts.clock,fixed.components,catalog,catalog.list()]) assert.ok(Object.isFrozen(obj));
  assert.throws(() => createRegistry([definition,definition]),/Duplicate/);
  assert.throws(() => createRegistry([input]),/Missing Original/);
  for (const override of [
    {schemaVersion:2},{id:'Bad'},{id:'foo--bar'},{id:'x'.repeat(33)},{label:'  '},{unknown:true},
    {tokens:{...definition.tokens,roundness:.51}},{tokens:{...definition.tokens,gap:NaN}},
    {tokens:{...definition.tokens,segments:121}},{tokens:{...definition.tokens,background:'#fff'}},
    {editions:{...definition.editions,white:'red'}},{editions:Object.create(definition.editions)},
    {presets:{...definition.presets,night:{glow:1.1,brightness:.2}}},
    {presets:{...definition.presets,night:{glow:0,brightness:.19}}},
    {typography:{labelFont:'serif'}},{components:{led:5}},{components:{other:()=>{}}},
    {layouts:{clock:{invented:()=>[]}}},{layouts:{clock:{signature:'bad'}}},
    {layouts:{other:{}}},{layouts:{github:{'repository-hub':()=>[]}}},
  ]) assert.throws(() => validateTheme({...input,...override}),TypeError);
  for (const {category} of entries) {
    const {layouts,registry} = require('../src/widgets/'+category+'/config');
    assert.deepEqual([...slugs[category]].sort(),Object.keys(layouts??registry).sort());
  }
});

test('Clock uses resolved geometry, styling, immutable override context and inherited default rendering', () => {
  let calls = 0;
  const fixture = fixtureDefinition(definition);
  const baseOverride = fixture.layouts.clock.signature;
  fixture.layouts.clock.signature = ctx => {
    calls++;
    assert.ok(Object.isFrozen(ctx) && Object.isFrozen(ctx.options) && Object.isFrozen(ctx.model.primary));
    assert.equal(ctx.frame.width,338);
    assert.equal(ctx.frame.density,3);
    assert.equal(Reflect.set(ctx.model.primary,'minutes','00'),false);
    assert.throws(() => ctx.model.refresh.setTime(0),/Read-only/);
    return baseOverride(ctx);
  };
  const scoped = createRegistry([definition,fixture]);
  const raw = {layout:'signature',timezone:'UTC'};
  const legacy = configure(raw);
  const options = configure({...raw,theme:id},undefined,scoped);
  const model = clockModel(reference,options);
  assert.deepEqual(model,clockModel(reference,legacy));
  const normal = drawFace(legacy,model,338,158,3);
  const themed = drawFace(options,model,338,158,3);
  assert.equal(calls,1);
  assert.ok(normal.every(cmd => cmd.font !== 'system'));
  assert.ok(themed.some(cmd => cmd.type==='rect' && cmd.color==='#D0F2C7'));
  assert.ok(themed.some(cmd => cmd.type==='rect' && cmd.color===options.theme.tokens.inactive));
  assert.equal(themed.at(-1).text,'FIXTURE / 34');
  assert.ok(themed.filter(cmd=>cmd.type==='text').every(cmd=>cmd.font==='system'));
  assert.notEqual(matrixWidth('10:12',options.theme.tokens),matrixWidth('10:12'));
  assert.equal(ringLevels(34,'progress',36).filter(Boolean).length,20);
  assert.equal(ringLevels(34,'position',36).indexOf(1),20);
  const alternate = configure({layout:'orbit',theme:id},undefined,scoped);
  assert.ok(drawFace(alternate,model,338,158,3).every(cmd=>!cmd.text?.includes('FIXTURE')));
  const modular = configure({layout:'modular',theme:id},undefined,scoped);
  assert.equal(modular.glow,.15);
  assert.equal(configure({layout:'modular',theme:id,preset:'soft-glow'},undefined,scoped).glow,.32);
  const manual = configure({theme:id,edition:'lavender',preset:'night',color:'#a00102',glow:.6,roundness:.23,brightness:.67},undefined,scoped);
  assert.deepEqual([manual.color,manual.glow,manual.brightness,manual.roundness],['#a00102',.6,.67,.23]);
  assert.equal(configure({theme:id,edition:'lavender',preset:'night'},undefined,scoped).color,'#DC9EFF');
});

test('the LED and layout dispatchers enforce their existing command surface', () => {
  for (const led of [
    () => {}, ({emitDefault}) => {emitDefault();emitDefault();},
    ({emitDefault}) => emitDefault({x:2}),
    ({emitDefault}) => emitDefault({radius:-1}),
    ({emitDefault}) => emitDefault({glow:Infinity}),
    ({emitDefault}) => emitDefault({color:'bad'}),
  ]) {
    const c=createRegistry([definition,{...input,components:{led}}]);
    const opts=configure({theme:id},undefined,c);
    assert.throws(() => drawing(opts,338,158,3).led(10,10,3,3,1),/LED/);
  }
  const c = createRegistry([definition,{...input,layouts:{clock:{signature:()=>[{type:'image'}]}}}]);
  const opts=configure({theme:id},undefined,c);
  assert.throws(() => drawFace(opts,clockModel(reference,opts),338,158,3),/override commands/);
});

function mockFileManager() {
  const files = new Map();
  return {files,joinPath:(...parts)=>parts.join('/'),documentsDirectory:()=>'/local',cacheDirectory:()=>'/cache',
    fileExists:path=>files.has(path),createDirectory:path=>files.set(path,''),readString:path=>files.get(path),
    listContents:path=>[...files.keys()].filter(name=>name.startsWith(path+'/')).map(name=>name.slice(path.length+1)),
    writeString:(path,value)=>files.set(path,value),remove:path=>files.delete(path),
    move:(source,target)=>{files.set(target,files.get(source));files.delete(source);}};
}

test('Life and Countdown stored instance theme precedence, normalization, recovery and public export', () => {
  const lifeConfig = require('../src/widgets/life/config');
  const life = require('../src/widgets/life/store');
  const lifeDemo = require('../src/widgets/life/demo').sample();
  const cd = require('../src/widgets/countdown/store');
  const cdDemo = require('../src/widgets/countdown/demo').sample('epoch');
  const {widgetModel} = require('../src/widgets/countdown/select');
  const profile = lifeDemo.profile;
  const instance = {id:'saved',profileId:profile.id,layout:'age',appearance:{theme:' '+id+' '}};
  const lifeInput = {...life.empty(),profile,instances:[instance]};
  const cdInput = {...cdDemo.library,instances:[{id:'saved',layout:'epoch',eventId:'launch-day',appearance:{theme:id}}]};
  for (const [storeModule,library] of [[life,lifeInput],[cd,cdInput]]) {
    const manager = mockFileManager();
    const store = storeModule.localStore(manager,'UTC',catalog);
    const legacy = {...library,instances:[{...library.instances[0],appearance:{}}]};
    const start = store.write(legacy,null);
    const oldBytes = [...manager.files].find(([key])=>key.endsWith(start))[1];
    assert.equal(store.read().library.instances[0].appearance.theme,undefined);
    assert.equal([...manager.files].find(([key])=>key.endsWith(start))[1],oldBytes);
    const latest = store.write(library,start);
    const saved = store.read().library;
    assert.equal(saved.instances[0].appearance.theme,id);
    const configured = p => storeModule===life ?
      lifeConfig.configure(life.resolveParameter(p,saved),undefined,profile,catalog) :
      widgetModel(p,'medium',saved,cdDemo.now,'UTC',catalog).options;
    assert.equal(configured({instanceId:'saved'}).themeId,id);
    assert.equal(configured({instanceId:'saved',appearance:{theme:id},theme:null}).themeId,'original');
    assert.equal(configured({instanceId:'saved',appearance:{theme:'bad'}}).themeId,'original');
    assert.equal(configured({instanceId:'saved',appearance:{theme:'original'},theme:id}).themeId,id);
    assert.equal(configured({instanceId:'missing'}).setupError,true);
    manager.files.set([...manager.files.keys()].find(key=>key.endsWith(latest)),'{bad');
    assert.equal(store.read().version,start);
  }
  const publicOptions = lifeConfig.publicParameter({layout:'age',appearance:{theme:id,tokens:input.tokens},
    birthDate:'2000-01-01',personalMessage:'private',milestones:['test']},undefined,catalog);
  assert.equal(publicOptions.theme,id);
  assert.ok(!['birthDate','personalMessage','milestones','tokens'].some(key=>Object.hasOwn(publicOptions,key)));
  assert.equal(lifeConfig.publicParameter({theme:'invalid'}).theme,'original');
  assert.ok(!Object.hasOwn(lifeConfig.publicParameter({}),'theme'));
  const legacy = widgetModel({layout:'epoch'},'medium',cdDemo.library,cdDemo.now,'UTC',catalog);
  const themed = widgetModel({layout:'epoch',theme:id},'medium',cdDemo.library,cdDemo.now,'UTC',catalog);
  assert.deepEqual(themed.model,legacy.model);
});

function adapterStubs() {
  class Widget {
    children=[];
    setPadding(){} addSpacer(){}
    addText(text){this.placeholder=text;return {};}
    addStack(){const value=new Widget();this.children.push(value);return value;}
    addImage(img){this.img=img;return {applyFittingContentMode(){},centerAlignImage(){}};}
  }
  return {
    ListWidget:Widget,
    Size:class { constructor(w,h){this.w=w;this.h=h;} },
    Color:class { constructor(hex,alpha){this.hex=hex;this.alpha=alpha;} },
    Rect:class { constructor(x,y,w,h){Object.assign(this,{x,y,w,h});} },
    Path:class { addRoundedRect(rect,radius){Object.assign(this,{rect,radius});} },
    Font:{systemFont:size=>({font:'system',size}),regularMonospacedSystemFont:size=>({font:'mono',size})},
    DrawContext:class {
      commands=[];
      setFillColor(v){this.color=v;} fillRect(rect){this.commands.push({rect,color:this.color.hex});}
      addPath(path){this.path=path;} fillPath(){this.commands.push({rect:this.path.rect,color:this.color.hex});}
      setFont(v){this.font=v;} setTextColor(v){this.ink=v;}
      setTextAlignedLeft(){} setTextAlignedCenter(){} setTextAlignedRight(){}
      drawTextInRect(text,rect){this.commands.push({rect,color:this.ink.hex,text,font:this.font.font});}
      getImage(){return {commands:this.commands,retina:this.respectScreenScale,opaque:this.opaque};}
    },
  };
}

test('native and browser adapters consume the same commands and tokens at equal frame and density', () => {
  const options = configure({theme:id,timezone:'UTC'},undefined,catalog);
  const frame = drawFace(options,clockModel(reference,options),338,158,3);
  const stubs = adapterStubs();
  const imageSrc = readFileSync(join(__dirname,'../src/platform/scriptable/image.js'),'utf8');
  const file = join(__dirname,'../src/platform/scriptable/image.js');
  const {createRequire} = require('node:module');
  const native = runInNewContext(imageSrc+'\nmodule.exports;', {...stubs,module:{exports:{}},require:createRequire(file)});
  const img = native.imageFor(frame,338,158,options.theme.tokens);
  const browser = [];
  const canvas = {getContext:()=>({
    scale:(...args)=>assert.deepEqual(args,[3,3]),
    fillRect(){browser.push({color:this.fillStyle});},
    beginPath(){},roundRect(){},fill(){browser.push({color:this.fillStyle});},
    fillText(text){browser.push({color:this.fillStyle,text,font:this.font.includes('system-ui')?'system':'mono'});},
  })};
  require('../src/platform/browser/canvas').paintCommands(canvas,frame,338,158,3,options.theme.tokens);
  assert.equal(img.commands[0].color,'#12182B');
  assert.ok(img.retina && img.opaque);
  assert.deepEqual(browser,Array.from(img.commands,({color,text,font})=>text===undefined?{color}:{color,text,font}));
});

test('every generated Scriptable entry uses the theme with background, glyphs, labels and Hub taps', async () => {
  const runs = entries.map(entry=>({...entry,layout:{
    clock:'signature',weather:'atmos',year:'epoch',battery:'reactor',github:'repository-hub',calendar:'signature',
    day:'continuum',moon:'luna',countdown:'epoch',life:'existence',
  }[entry.category]}));
  runs.push({...runs.find(entry=>entry.category==='github'),layout:'commit'}, {...runs[0],unsupported:true});
  for (const {category,script,layout,unsupported} of runs) {
    const production = readFileSync(join(__dirname,'..',script),'utf8');
    assert.ok(!production.includes(id));
    const source = injectTheme(production);
    const files = mockFileManager();
    const hub=category==='github'&&layout==='repository-hub';
    const parameter = {layout,theme:id,timezone:'UTC',demo:!hub,
      repositories:['octocat/project','octocat/second'],showOpenIssues:false,provider:'sample'};
    let widget,completed=false;
    await runInNewContext('(async()=>{\n'+source+'\n})()',{
      ...adapterStubs(),
      config:{runsInWidget:true,widgetFamily:unsupported?'accessoryInline':hub?'large':'medium'},
      args:{widgetParameter:JSON.stringify(parameter)},FileManager:{local:()=>files},Keychain:{contains:()=>false},
      Device:{screenSize:()=>({width:390,height:844}),screenScale:()=>3,locale:()=> 'en-GB',
        batteryLevel:()=>.64,isDischarging:()=>true},
      Script:{setWidget:v=>{widget=v;},complete:()=>{completed=true;}},
      Request:class {
        constructor(url){assert.equal(hub,true);this.url=url;}
        async loadString(){
          this.response={statusCode:200,headers:{}};
          const name=this.url.split('/').at(-1);
          return JSON.stringify({name,full_name:'octocat/'+name,stargazers_count:42,watchers_count:42,
            forks_count:2,language:'JavaScript',description:'Sample repo',pushed_at:'2026-11-29T12:00:00Z'});
        }
      },
    });
    assert.ok(completed,category);
    if (unsupported) {
      assert.equal(widget.backgroundColor.hex,'#000000');
      assert.match(widget.placeholder,/Small or Medium/);
      assert.ok(!widget.img);
      continue;
    }
    assert.equal(widget.backgroundColor.hex,'#12182B',category);
    const slices=hub?widget.children:[widget];
    if (hub) {
      assert.deepEqual(slices.map(x=>x.url).filter(Boolean),['https://github.com/octocat/project','https://github.com/octocat/second']);
      assert.ok(slices.every(x=>x.backgroundColor.hex==='#12182B'));
    }
    for (const segment of slices) {
      assert.equal(segment.img.commands[0].color,'#12182B',category);
      assert.ok(segment.img.retina && segment.img.opaque,category);
    }
    const commands=slices.flatMap(segment=>segment.img.commands);
    assert.ok(commands.some(cmd=>cmd.font==='system'),category);
    if (!hub) assert.ok(commands.some(cmd=>cmd.color==='#D0F2C7'),category);
    if (category==='clock') assert.ok(commands.some(cmd=>cmd.text?.includes('FIXTURE / ')));
  }
});

test('all category parsers preserve legacy inputs and resolve only their supported theme fields', () => {
  for (const {category} of entries) {
    const {configure,layouts,registry} = require('../src/widgets/'+category+'/config');
    const [layout,spec] = Object.entries(layouts??registry)[0];
    const supportsNested = ['life','countdown'].includes(category);
    const options = value => (supportsNested||category==='calendar') ?
      configure(value,spec.family,undefined,catalog) : configure(value,spec.family,catalog);
    assert.deepEqual(options(layout),options(JSON.stringify({layout,theme:'original'})),category);
    assert.equal(options({layout,theme:id}).themeId,id,category);
    assert.equal(options(Object.assign(Object.create({theme:id}),{layout})).themeId,'original',category);
    assert.equal(options({layout,appearance:{theme:id}}).themeId,supportsNested?id:'original',category);
    assert.deepEqual(options({layout,theme:{id}}),options({layout}),category);
    assert.equal(options('{malformed').themeId,'original',category);
  }
});
