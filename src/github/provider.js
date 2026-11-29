const { login, repository, layouts } = require('./config');
const { iso, add, validDate, periodFor, normalizeDays, dayList, stats, streaks, isCount } = require('./calendar');

const root = 'https://api.github.com';
const minute = 60000;
const contributionQuery = `query TiloContributions($login:String!,$from:DateTime!,$to:DateTime!){
  user(login:$login){login contributionsCollection(from:$from,to:$to){
    contributionCalendar{weeks{contributionDays{date contributionCount contributionLevel}}}}}
  rateLimit{remaining resetAt}
}`;
const defaultContributionQuery = `query TiloDefaultContributions($login:String!){
  user(login:$login){login contributionsCollection{
    contributionCalendar{weeks{contributionDays{date contributionCount contributionLevel}}}}}
  rateLimit{remaining resetAt}
}`;
const repoQuery = `query TiloRepository($owner:String!,$name:String!){
  repository(owner:$owner,name:$name){name nameWithOwner isPrivate isArchived updatedAt stargazerCount forkCount
    primaryLanguage{name} issues(states:[OPEN]){totalCount}}
  rateLimit{remaining resetAt}
}`;

class ProviderError extends Error {
  constructor(kind, retryAt = 0) { super(kind); this.kind = kind; this.retryAt = retryAt; }
}
const headersOf = headers => Object.fromEntries(Object.entries(headers || {}).map(([key,value]) => [key.toLowerCase(),String(value)]));
const count = value => isCount(value) ? value : null;
const dateStamp = value => typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : null;
const shorten = (value, max) => typeof value === 'string' ? value.slice(0,max) : '';
const repoURL = name => repository(name) ? 'https://github.com/' + name : '';
const profileURL = name => login(name) ? 'https://github.com/' + name : '';

function classify(response, now) {
  const { status, body } = response;
  const headers = headersOf(response.headers);
  const retry = Number(headers['retry-after']);
  const reset = Number(headers['x-ratelimit-reset']);
  const rate = status === 429 || (status === 403 && (headers['x-ratelimit-remaining'] === '0' ||
    Number.isFinite(retry) || /rate limit/i.test(typeof body?.message === 'string' ? body.message : '')));
  if (rate) return new ProviderError('rate', Math.max(now + minute,
    Number.isFinite(retry) ? now + retry * 1000 : 0,
    headers['x-ratelimit-remaining'] === '0' && Number.isFinite(reset) ? reset * 1000 : 0));
  if (status === 401) return new ProviderError('auth');
  if (status === 403) return new ProviderError('permission');
  if (status === 404) return new ProviderError('not-found');
  if (status < 200 || status >= 300 || !body || typeof body !== 'object') return new ProviderError('network');
  return null;
}

function cacheClient(io, now) {
  async function load(key, ttl, stamp, limiter, fetcher, validate) {
    const old = io.read(key);
    const valid = old && Number.isFinite(old.at) && old.at <= now && validate(old.value);
    if (valid && old.stamp === stamp && now - old.at < ttl * minute) {
      return { value:old.value, at:old.at, state:'cached' };
    }
    const gate = io.read(limiter);
    if (Number.isFinite(gate?.until) && gate.until > now) {
      if (valid) return { value:old.value, at:old.at, state:'stale', error:gate.kind, retryAt:gate.until };
      return { value:null, at:null, state:'unavailable', error:gate.kind, retryAt:gate.until };
    }
    try {
      const value = await fetcher();
      if (!validate(value)) throw new ProviderError('invalid');
      io.write(key,{ value, at:now, stamp });
      return { value, at:now, state:'fresh' };
    } catch (error) {
      const kind = error instanceof ProviderError ? error.kind : 'network';
      const retries = gate?.kind === kind && Number.isFinite(gate.retries) ? Math.min(5,gate.retries + 1) : 1;
      const backsOff = kind === 'rate' || kind === 'network';
      const retryAt = backsOff ? Math.max(error?.retryAt || 0, now + (2 ** retries) * minute) : 0;
      if (backsOff) io.write(limiter,{ until:retryAt, kind, retries });
      if (valid && !['auth','permission','not-found'].includes(kind)) return { value:old.value, at:old.at, state:'stale', error:kind, retryAt };
      return { value:null, at:null, state:'unavailable', error:kind, retryAt };
    }
  }
  return { load };
}

function normalizedProfile(body) {
  const username = login(body?.login);
  if (!username) throw new ProviderError('invalid');
  return { username, name:shorten(body.name,80), publicRepositories:count(body.public_repos), followers:count(body.followers),
    following:count(body.following), url:profileURL(username) };
}
function normalizedRepo(body, issues, requested) {
  const fullName = repository(body.full_name) || requested;
  const validIdentity = repository(body.full_name) || repository(body.nameWithOwner);
  if (!validIdentity) throw new ProviderError('invalid');
  return { fullName:validIdentity, name:shorten(body.name,100) || fullName.split('/')[1],
    language:shorten(body.language || body.primaryLanguage?.name,35),
    visibility:body.private || body.isPrivate ? 'private' : 'public',
    archived:body.archived === true || body.isArchived === true,
    updatedAt:dateStamp(body.updated_at || body.updatedAt), stars:count(body.stargazers_count ?? body.stargazerCount),
    forks:count(body.forks_count ?? body.forkCount), openIssues:count(issues), url:repoURL(validIdentity) };
}
const validRepo = val => !!repository(val?.fullName) && typeof val.name === 'string' &&
  ['stars','forks','openIssues'].every(key => val[key] === null || isCount(val[key]));
const validProfile = val => !!login(val?.username) && ['publicRepositories','followers','following']
  .every(key => val[key] === null || isCount(val[key]));
const validCalendar = val => validDate(val?.period?.start) && validDate(val?.period?.end) && validDate(val?.period?.until) &&
  Array.isArray(val?.days) && val.days.length > 0 && val.days.every(row => validDate(row.date) && isCount(row.count));

async function fetchGitHub(config, io, now = Date.now()) {
  const today = iso(now);
  const cached = cacheClient(io, now);
  const auth = config.publicOnly ? null : io.credential(config.accountId);
  const scoped = 'a/' + config.accountId.toLowerCase() + '/' + (auth?.generation || 'none') + '/';
  const api = async (path, method = 'GET', payload, credential) => {
    const response = await io.request({ url:root + path, method, payload, token:credential?.token });
    const error = classify(response, now);
    if (error) throw error;
    return { body:response.body, headers:headersOf(response.headers) };
  };
  async function graph(query, variables) {
    const { body } = await api('/graphql','POST',{query,variables},auth);
    const errors = Array.isArray(body.errors) ? body.errors : [];
    if (errors.some(error => error?.type === 'RATE_LIMITED' || error?.extensions?.type === 'RATE_LIMITED')) {
      throw new ProviderError('rate',Date.parse(body.data?.rateLimit?.resetAt) || 0);
    }
    if (body.data?.rateLimit?.remaining === 0) {
      const until = Date.parse(body.data.rateLimit.resetAt);
      if (until > now) io.write(scoped + 'graph-limit',{until,kind:'rate',retries:0});
    }
    return { data:body.data || {}, errors };
  }
  function graphError(errors) {
    const kinds = errors.flatMap(error => [error?.type,error?.extensions?.type,error?.extensions?.code])
      .filter(value => typeof value === 'string').map(value => value.toUpperCase());
    if (kinds.includes('UNAUTHORIZED')) return new ProviderError('auth');
    if (kinds.some(kind => ['FORBIDDEN','INSUFFICIENT_SCOPES','INSUFFICIENTSCOPES'].includes(kind)) ||
        errors.some(error => /resource not accessible|insufficient scope/i.test(error?.message || ''))) {
      return new ProviderError('permission');
    }
    if (kinds.includes('NOT_FOUND')) return new ProviderError('not-found');
    if (errors.some(error => /date range|time range|within one year|from date|to date/i.test(error?.message || ''))) {
      return new ProviderError('range');
    }
    return new ProviderError(errors.length ? 'graphql' : 'empty');
  }
  async function contribution(period) {
    if (!config.username) return {value:null,error:'setup'};
    if (!auth) return {value:null,error:'auth'};
    const path = scoped + 'user/' + config.username.toLowerCase() + '/contrib/' + period.key;
    return cached.load(path,period.historical ? 1440 : 30,period.until,scoped + 'graph-limit',async () => {
      const queryDays = async (query,variables) => {
        const {data,errors} = await graph(query,variables);
        const calendar = data.user?.contributionsCollection?.contributionCalendar;
        const days = normalizeDays(calendar).filter(row => row.date >= period.start && row.date <= period.until);
        if (!days.length) throw graphError(errors);
        return {period,days};
      };
      try {
        return await queryDays(contributionQuery,{
          login:config.username, from:period.start + 'T00:00:00Z',
          to:period.until === today ? new Date(now).toISOString() : period.until + 'T23:59:59Z',
        });
      } catch (error) {
        // GitHub supports an unbounded, trailing-year query when explicit date arguments fail.
        if (period.key !== 'rolling' || !['range','graphql','empty'].includes(error.kind)) throw error;
        return await queryDays(defaultContributionQuery,{login:config.username});
      }
    },validCalendar);
  }
  async function profile() {
    if (!config.username) return {value:null,error:'setup'};
    return cached.load('public/profile/' + config.username.toLowerCase(),60,'', 'public/rest-limit',async () =>
      normalizedProfile((await api('/users/' + encodeURIComponent(config.username))).body),validProfile);
  }
  async function getRepo(name) {
    if (config.includePrivate && !auth) return {value:null,error:'auth',name};
    const useGraph = config.includePrivate && auth;
    const prefix = useGraph ? scoped : 'public/';
    const [owner,repo] = name.split('/');
    const path = '/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo);
    const result = await cached.load(prefix + 'repo/' + name.toLowerCase() + '/issues-' + config.showOpenIssues,60,'',
      prefix + (useGraph ? 'graph-limit' : 'rest-limit'),async () => {
        if (useGraph) {
          const {data,errors} = await graph(repoQuery,{owner,name:repo});
          if (!data.repository) throw graphError(errors);
          return normalizedRepo(data.repository,data.repository.issues?.totalCount,name);
        }
        const {body} = await api(path);
        if (body.private === true) throw new ProviderError('permission');
        let issues = null;
        if (config.showOpenIssues) {
          let known = 0;
          for (let page = 1; page <= 10; page++) {
            let result;
            try { result = await api(path + '/issues?state=open&per_page=100&page=' + page); }
            catch(error) {
              if (error.retryAt > now) io.write('public/rest-limit',{until:error.retryAt,kind:error.kind,retries:1});
              break;
            }
            if (!Array.isArray(result.body) || result.body.some(issue => !isCount(issue?.number))) break;
            known += result.body.filter(issue => !issue.pull_request).length;
            const next = /rel="?next"?/.test(result.headers.link || '');
            if (!next) { issues = known; break; }
          }
        }
        return normalizedRepo(body,issues,name);
      },validRepo);
    return {...result,name};
  }
  const spec = layouts[config.layout];
  const wanted = periodFor(today,config);
  const annual = spec.repositories ? null : await contribution(wanted);
  const profileResult = spec.profile ? await profile() : null;
  const currentYear = config.goal.enabled ? periodFor(today,{...config,year:null},'calendar-year') : null;
  const goal = currentYear ? (wanted.key === currentYear.key ? annual : await contribution(currentYear)) : null;
  const historyNeeded = config.extendedHistory && ['streak','discipline'].includes(config.layout) && annual?.value;
  const olderEnd = historyNeeded ? add(annual.value.period.start,-1) : null;
  const older = historyNeeded ? await contribution({start:add(olderEnd,-364),end:olderEnd,
    until:olderEnd,key:'before-' + olderEnd,historical:true}) : null;
  const featured = config.layout === 'command-center' && config.featuredRepository ? config.featuredRepository : '';
  const names = spec.repositories ? config.repositories : featured ? [featured] : [];
  const repos = [];
  for (const name of names) repos.push(await getRepo(name));
  if (config.repositorySort === 'stars') repos.sort((a,b) => (b.value?.stars ?? -1) - (a.value?.stars ?? -1));
  if (config.repositorySort === 'updated') repos.sort((a,b) =>
    (Date.parse(b.value?.updatedAt) || 0) - (Date.parse(a.value?.updatedAt) || 0));
  return {today,wanted,annual,older,goal,profile:profileResult,repos,featured,
    repoSetup:!!spec.repositories && !names.length,now};
}

function viewModel(result, config) {
  const period = result.annual?.value?.period || result.wanted;
  const days = dayList(period,result.annual?.value?.days || []);
  const anchor = period.until;
  const snapshotToday = period.historical ? result.today : anchor;
  const older = result.older?.value;
  const recent = count => dayList({start:add(snapshotToday,-count+1),end:snapshotToday,until:snapshotToday},
    result.annual?.value?.days || []);
  const active = stats(days);
  const runs = streaks([...(older ? dayList(older.period,older.days) : []), ...days],snapshotToday,config.allowUnfinishedCurrentDay);
  const calendarGoal = result.goal?.value;
  const profile = result.profile?.value;
  const amount = calendarGoal ? stats(dayList(calendarGoal.period,calendarGoal.days)) : null;
  const statuses = [result.annual,result.profile,result.goal,result.older,...result.repos].filter(Boolean);
  const stale = statuses.some(row => row.state === 'stale');
  const times = statuses.map(row => row.at).filter(Number.isFinite);
  const sync = times.length ? Math.min(...times) : null;
  const errors = statuses.map(row => row.error).filter(Boolean);
  const messages = { setup:'SET USERNAME IN PARAMETER', auth:'ADD OR REPLACE TOKEN', permission:'CHECK TOKEN PERMISSIONS',
    rate:'RATE LIMITED', 'not-found':'GITHUB SOURCE NOT FOUND', network:'GITHUB UNAVAILABLE', range:'GITHUB REJECTED DATE RANGE',
    graphql:'GITHUB REJECTED CALENDAR QUERY', empty:'NO CALENDAR RECORDS RETURNED', invalid:'DATA UNAVAILABLE' };
  const warning = result.repoSetup ? 'SET REPOSITORIES IN PARAMETER' : stale ? 'STALE SNAPSHOT' :
    errors.length ? messages[errors[0]] || 'DATA UNAVAILABLE' :
      result.annual?.value && !active.complete ? 'PARTIAL DATA' : '';
  const repoIssuePartial = result.repos.some(row => row.value && config.showOpenIssues && row.value.openIssues === null);
  return { ...result, period, days, anchor:snapshotToday, recent, active, runs, profile, warning:warning || (repoIssuePartial ? 'ISSUE COUNT UNAVAILABLE' : ''),
    freshness: result.demo ? 'DEMO' : sync === null ? '' :
      (stale ? 'STALE / ' : statuses.some(row => row.state === 'cached') ? 'CACHED / ' : 'DATA SYNC / ') +
      Math.max(0,Math.floor((result.now-sync)/minute)) + ' MIN AGO',
    retryAt:Math.max(0,...statuses.map(row => row.retryAt || 0)), goalStats:amount,
    monthly:stats(days.filter(day => day.date.slice(0,7) === snapshotToday.slice(0,7))),
  };
}
module.exports = { fetchGitHub, viewModel, classify, normalizedRepo, normalizedProfile, repoURL, profileURL, ProviderError };
