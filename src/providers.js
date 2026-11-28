const twoDigits = value => String(value).padStart(2, '0');

function clock(now, { clock: format }) {
  const hours = now.getHours();
  const twelveHour = format === '12h';
  return {
    label: 'CLOCK',
    value: twoDigits(twelveHour ? hours % 12 || 12 : hours) + ':' + twoDigits(now.getMinutes()),
    detail: twelveHour ? (hours < 12 ? 'AM' : 'PM') : 'LOCAL TIME',
    refresh: new Date(now.getTime() + 60000 - now.getTime() % 60000),
  };
}

function battery(now, _preferences, device) {
  const level = device.batteryLevel();
  const known = Number.isFinite(level) && level >= 0 && level <= 1;
  return {
    label: 'BATTERY',
    value: known ? Math.round(level * 100) + '%' : '--',
    detail: known ? (device.isCharging() ? 'CHARGING' : 'BATTERY LEVEL') : 'UNAVAILABLE',
    progress: known ? level : null,
    refresh: new Date(now.getTime() + 15 * 60000),
  };
}

function calendarProgress(now, unit) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const date = now.getDate();
  const isDay = unit === 'day';
  const start = isDay ? new Date(year, month, date) : new Date(year, 0, 1);
  const end = isDay ? new Date(year, month, date + 1) : new Date(year + 1, 0, 1);
  const progress = (now - start) / (end - start);
  return {
    label: isDay ? 'DAY PROGRESS' : 'YEAR PROGRESS',
    value: Math.floor(progress * 100) + '%',
    detail: isDay ? 'LOCAL DAY' : String(year),
    progress,
    refresh: new Date(Math.min(end.getTime(), now.getTime() + (isDay ? 15 : 60) * 60000)),
  };
}

const providers = {
  clock,
  battery,
  'day-progress': now => calendarProgress(now, 'day'),
  'year-progress': now => calendarProgress(now, 'year'),
};

module.exports = { providers };
