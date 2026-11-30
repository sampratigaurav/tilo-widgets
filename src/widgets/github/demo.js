const { periodFor, dates } = require('./calendar');
const today = '2026-11-29';
function demo(config, density = 60) {
  const wanted = periodFor(today,config);
  const make = period => ({
    period,
    days:dates(period.start,period.until).map((date,i,array) => {
      const n = Number(date.replace(/-/g,''));
      const r = (Math.imul(n ^ (n >>> 11), 2654435761) >>> 0) % 100;
      const active = r < density || (density > 0 && i >= array.length-9);
      const count = active ? 1 + ((Math.imul(n ^ (n >>> 5), 2246822519) >>> 0) % 16) : 0;
      return {date,count,level:count ? Math.min(4,Math.ceil(count/4)) : 0};
    }),
  });
  const repos = [
    ['tilo-widgets','JavaScript',128,24,7], ['developer-dashboard','TypeScript',86,13,4], ['pixel-engine','Python',42,8,2],
  ].map(([name,language,stars,forks,openIssues]) => ({
    state:'fresh',value:{name,fullName:'developer/'+name,language,stars,forks,openIssues,visibility:'public'},
  }));
  return {
    today,wanted,annual:{state:'fresh',value:make(wanted)},now:Date.parse(today+'T15:00:00Z'),demo:true,
    goal:config.goal.enabled ? {state:'fresh',value:make(periodFor(today,{...config,year:null},'calendar-year'))} : null,
    profile:{state:'fresh',value:{username:'developer',publicRepositories:28,followers:146,following:83}},
    repos:config.layout === 'repository' || config.layout === 'command-center' ? repos.slice(0,1) : repos,
    featured:'developer/tilo-widgets',
  };
}
module.exports = { demo };
