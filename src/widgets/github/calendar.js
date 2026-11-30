const dayMs = 86400000;
const months = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
const iso = instant => new Date(instant).toISOString().slice(0,10);
function validDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const time = Date.parse(date + 'T00:00:00Z');
  return Number.isFinite(time) && iso(time) === date;
}
const timeOf = date => Date.parse(date + 'T00:00:00Z');
const add = (date, days) => iso(timeOf(date) + dayMs * days);
const formatDay = day => day ? months[Number(day.slice(5,7))-1] + ' ' + day.slice(8) : '';
const weekday = day => new Date(timeOf(day)).getUTCDay();
function dates(start, end) {
  const count = (timeOf(end) - timeOf(start)) / dayMs + 1;
  return count >= 1 && count <= 366 ? Array.from({length:count},(_,i) => add(start,i)) : [];
}
function periodFor(today, config, requested = config.period) {
  const currentYear = Number(today.slice(0,4));
  const year = Math.min(currentYear, config.year || currentYear);
  if (requested === 'calendar-year') {
    const start = year + '-01-01';
    const end = year + '-12-31';
    return { start, end, until: today < end ? today : end, key: 'year-' + year, historical: year < currentYear };
  }
  return { start: add(today,-364), end: today, until: today, key: 'rolling', historical:false };
}
const levels = { NONE:0, FIRST_QUARTILE:1, SECOND_QUARTILE:2, THIRD_QUARTILE:3, FOURTH_QUARTILE:4 };
const isCount = n => Number.isSafeInteger(n) && n >= 0;
function normalizeDays(calendar) {
  const source = Array.isArray(calendar?.weeks) ? calendar.weeks : [];
  const raw = source.flatMap(week => Array.isArray(week?.contributionDays) ? week.contributionDays : []);
  const byDate = new Map();
  for (const row of raw) if (validDate(row?.date) && isCount(row.contributionCount)) {
    const next = { date:row.date, count:row.contributionCount,
      level: Object.prototype.hasOwnProperty.call(levels,row.contributionLevel) ? levels[row.contributionLevel] : null };
    if (!byDate.has(row.date)) byDate.set(row.date,next);
    else {
      const prior = byDate.get(row.date);
      if (prior && (prior.count !== next.count || prior.level !== next.level)) byDate.set(row.date,null);
    }
  }
  return Array.from(byDate.values()).filter(Boolean).sort((a,b) => a.date.localeCompare(b.date));
}
function dayList(period, rows) {
  const index = new Map(rows.map(row => [row.date,row]));
  return dates(period.start,period.end).map(date => {
    if (date > period.until) return {date,kind:'future',count:null};
    const value = index.get(date);
    return isCount(value?.count) ? { ...value,kind:'known' } : {date,kind:'missing',count:null};
  });
}
function stats(days) {
  const actual = days.filter(day => day.kind !== 'future');
  const known = actual.filter(day => day.kind === 'known');
  const complete = known.length > 0 && known.length === actual.length;
  const active = known.filter(day => day.count > 0).length;
  return { total: known.length ? known.reduce((sum,day) => sum + day.count,0) : null, active: known.length ? active : null,
    rate: complete ? active * 100 / known.length : null, complete, coverage:known.length };
}
function streaks(days, today, allowPending = true) {
  const actual = days.filter(day => day.kind !== 'future' && day.date <= today);
  const coverage = actual.some(day => day.kind === 'known');
  const complete = coverage && actual.every((d,i) => d.kind === 'known' && (!i || d.date === add(actual[i-1].date,1)));
  let longest = 0;
  let running = 0;
  for (let i = 0; i < actual.length; i++) {
    const day = actual[i];
    if (i && day.date !== add(actual[i-1].date,1)) running = 0;
    running = day.kind === 'known' && day.count > 0 ? running+1 : 0;
    longest = Math.max(longest,running);
  }
  let i = actual.length - 1;
  const last = actual[i];
  const todayCount = last?.date === today && last.kind === 'known' ? last.count : null;
  if (todayCount === 0 && allowPending) i--;
  let current = 0;
  let expected = todayCount === 0 && allowPending ? add(today,-1) : today;
  while (i >= 0 && actual[i].date === expected && actual[i].kind === 'known' && actual[i].count > 0) {
    current++;
    expected = add(expected,-1);
    i--;
  }
  const stoppedByZero = i >= 0 && actual[i].date === expected && actual[i].kind === 'known' && actual[i].count === 0;
  return {
    current: todayCount !== null && (current > 0 || stoppedByZero) ? current : null,
    currentLower: current > 0 && !stoppedByZero,
    longest: coverage ? longest : null, longestLower: coverage && !complete,
    todayCount, todayStatus: todayCount === null ? 'TODAY DATA UNAVAILABLE' :
      todayCount > 0 ? 'ACTIVE TODAY' : allowPending ? 'TODAY PENDING' : 'NO ACTIVITY TODAY',
  };
}
function intensity(day, config) {
  if (day.kind !== 'known') return null;
  if (day.count === 0) return 0;
  if (config.intensityMode === 'binary') return 4;
  if (config.intensityMode === 'github-relative' && day.level >= 1 && day.level <= 4) return day.level;
  return config.fixedThresholds.filter(cut => day.count >= cut).length;
}
function chartScale(days) {
  return Math.max(1,...days.map(day => day.count || 0));
}

module.exports = { iso, add, dates, validDate, weekday, formatDay, months, periodFor, normalizeDays, dayList, stats, streaks,
  intensity, chartScale, isCount };
