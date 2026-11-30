const { deviceSize, imageFor } = require('../../platform/scriptable/image');
const { configure, original, login } = require('./config');
const { fetchGitHub, viewModel, repoURL, profileURL } = require('./provider');
const { composition, hubRegions } = require('./face');
const { demo } = require('./demo');

function scriptableIO() {
  const files = FileManager.local();
  const root = files.joinPath(files.cacheDirectory(),'tilo-github-v1');
  const path = key => files.joinPath(root,encodeURIComponent(key)+'.json');
  const keyFor = (kind,id) => 'tilo.github.'+kind+'.'+id.toLowerCase();
  return {
    read(key) { try { return JSON.parse(files.readString(path(key))); } catch { return null; } },
    write(key,value) {
      try {
        if (!files.fileExists(root)) files.createDirectory(root,true);
        files.writeString(path(key),JSON.stringify(value));
      } catch { /* Cached rendering is optional. */ }
    },
    credential(id) {
      try {
        const key = keyFor('credential',id);
        if (!Keychain.contains(key)) return null;
        const data = JSON.parse(Keychain.get(key));
        return typeof data.token === 'string' && /^[a-zA-Z0-9_-]{20,255}$/.test(data.token) &&
          /^[a-zA-Z0-9-]{8,80}$/.test(data.generation) ? data : null;
      } catch { return null; }
    },
    save(id,token) {
      Keychain.set(keyFor('credential',id),JSON.stringify({token,generation:UUID.string()}));
      this.purge(id);
    },
    remove(id) {
      const key = keyFor('credential',id);
      if (Keychain.contains(key)) Keychain.remove(key);
      this.purge(id);
    },
    username(id) {
      const key = keyFor('username',id);
      return Keychain.contains(key) ? login(Keychain.get(key)) : '';
    },
    setUsername(id,name) { Keychain.set(keyFor('username',id),name); },
    purge(id) {
      const prefix = encodeURIComponent('a/'+id.toLowerCase()+'/');
      try {
        for (const file of files.listContents(root)) if (file.startsWith(prefix)) {
          try { files.remove(files.joinPath(root,file)); } catch { /* Old credential generation remains inaccessible. */ }
        }
      } catch { /* There may be no data to remove. */ }
    },
    async request({ url,method,payload,token }) {
      const req = new Request(url);
      req.method = method;
      req.timeoutInterval = 15;
      // Refuse redirects on authenticated requests so credentials stay at api.github.com.
      if (token) req.onRedirect = () => null;
      req.headers = { Accept:'application/vnd.github+json','User-Agent':'Tilo-GitHub-Scriptable',
        ...(token ? { Authorization:'Bearer '+token } : {}),
        ...(payload ? { 'Content-Type':'application/json' } : {}) };
      if (payload) req.body = JSON.stringify(payload);
      const raw = await req.loadString();
      let body;
      try { body = JSON.parse(raw); } catch { body = null; }
      return { status:req.response?.statusCode,headers:req.response?.headers,body };
    },
  };
}

async function setup(io,o) {
  const message = async (title,body) => {
    const a = new Alert(); a.title = title; a.message = body; a.addAction('OK'); await a.presentAlert();
  };
  const a = new Alert();
  a.title = 'Tilo GitHub · '+o.accountId;
  a.addAction('Preview with live data'); a.addAction('Preview with demo data'); a.addAction('Set username');
  a.addAction('Save or replace token'); a.addDestructiveAction('Remove token and authenticated cache');
  a.addCancelAction('Close');
  const index = await a.presentSheet();
  if (index === 0 || index === 1) return index === 1 ? 'demo' : 'live';
  if (index === 2) {
    const b = new Alert(); b.title = 'GitHub username';
    b.addTextField('Username',o.username || io.username(o.accountId));
    b.addAction('Save'); b.addCancelAction('Cancel');
    if (await b.presentAlert() === 0) {
      const value = login(b.textFieldValue(0).trim());
      if (value) io.setUsername(o.accountId,value);
      else await message('Invalid username','Enter a valid GitHub account name.');
    }
  }
  if (index === 3) {
    const b = new Alert(); b.title = 'GitHub token';
    b.message = 'The token is stored in Scriptable Keychain for this account ID.';
    b.addSecureTextField('Personal access token');
    b.addAction('Verify and save'); b.addCancelAction('Cancel');
    if (await b.presentAlert() === 0) {
      const token = b.textFieldValue(0).trim();
      let saved = false;
      try {
        if (!/^[a-zA-Z0-9_-]{20,255}$/.test(token)) throw new Error('invalid');
        const result = await io.request({url:'https://api.github.com/graphql',method:'POST',token,
          payload:{query:'query TiloVerify { viewer { login contributionsCollection { contributionCalendar { totalContributions } } } }'}});
        const viewer = result.body?.data?.viewer;
        if (result.status !== 200 || !login(viewer?.login) ||
            !Number.isSafeInteger(viewer?.contributionsCollection?.contributionCalendar?.totalContributions)) throw new Error('unverified');
        io.save(o.accountId,token);
        if (!io.username(o.accountId)) io.setUsername(o.accountId,viewer.login);
        saved = true;
      } catch { /* Provider bodies can contain private context and must never be shown or logged. */ }
      await message(saved ? 'Token saved' : 'Token not verified',saved ?
        'Contribution access was verified for the token owner.' : 'Check GraphQL contribution permissions and try again. Your previous credential is unchanged.');
    }
  }
  if (index === 4) io.remove(o.accountId);
  return 'close';
}

function nativeSize(screen,family) {
  const [w,h] = deviceSize(screen,'medium');
  return [w,family === 'large' ? w + Math.round(h*0.105) : h];
}

function installImage(widget,items,w,h,tokens) {
  const image = widget.addImage(imageFor(items,w,h,tokens));
  image.imageSize = new Size(w,h);
  image.applyFittingContentMode();
  image.centerAlignImage();
}

function installHub(widget,items,w,h,density,rows,tokens = original) {
  const scale = Math.min(w/338,h/354);
  const top = (h-354*scale)/2;
  const snap = v => Math.round(v*density)/density;
  const boundaries = [0];
  const links = [];
  for (const [i,r] of hubRegions(rows.length).entries()) {
    boundaries.push(snap(top+(r.top-2)*scale));
    links.push('');
    boundaries.push(snap(top+(r.bottom+2)*scale));
    links.push(repoURL(rows[i]?.value?.fullName));
  }
  boundaries.push(h);
  links.push('');
  widget.spacing = 0;
  for (let i=0;i<links.length;i++) {
    const y = boundaries[i];
    const height = boundaries[i+1]-y;
    const slice = items.filter(item => item.y >= y && item.y < boundaries[i+1]).map(item => ({...item,y:item.y-y}));
    const stack = widget.addStack();
    stack.size = new Size(w,height);
    if (links[i]) stack.url = links[i];
    stack.backgroundColor = new Color(tokens.background);
    installImage(stack,slice,w,height,tokens);
  }
}

async function run(defaultParameter) {
  const widget = new ListWidget();
  widget.backgroundColor = new Color(original.background);
  const family = config.widgetFamily;
  if (config.runsInWidget && !['medium','large'].includes(family)) {
    widget.addText('Tilo GitHub · Medium or Large').textColor = new Color(original.white);
  } else {
    const o = configure(args.widgetParameter || defaultParameter,family);
    widget.backgroundColor = new Color(o.theme.tokens.background);
    const io = scriptableIO();
    if (config.runsInApp) {
      const mode = await setup(io,o);
      if (mode === 'close') { Script.complete(); return; }
      if (mode === 'demo') o.demo = true;
    }
    if (!o.username) o.username = io.username(o.accountId);
    const result = o.demo ? demo(o) : await fetchGitHub(o,io);
    const model = viewModel(result,o);
    const [w,h] = nativeSize(Device.screenSize(),o.family);
    const density = Device.screenScale();
    const items = composition(o,model,w,h,density);
    widget.setPadding(0,0,0,0);
    widget.refreshAfterDate = new Date(Math.max(Date.now()+1800000,model.retryAt));
    if (o.layout === 'repository-hub') installHub(widget,items,w,h,density,o.demo ? model.repos.map(() => ({})) : model.repos,o.theme.tokens);
    else {
      widget.addSpacer();
      installImage(widget,items,w,h,o.theme.tokens);
      widget.addSpacer();
      const link = o.layout === 'repository' ? repoURL(model.repos[0]?.value?.fullName) : profileURL(o.username || model.profile?.username);
      if (link && !o.demo) widget.url = link;
    }
    if (config.runsInApp) {
      if (o.family === 'large') await widget.presentLarge();
      else await widget.presentMedium();
    }
  }
  if (config.runsInWidget) Script.setWidget(widget);
  Script.complete();
}
module.exports = { run, nativeSize, installHub, scriptableIO, setup };
