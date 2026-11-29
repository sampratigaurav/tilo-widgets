const digits = value => String(value).padStart(2, '0');
const dateNames = new Intl.DateTimeFormat('en-US', {
  weekday: 'short', month: 'short', day: '2-digit', timeZone: 'UTC',
});

function formatOffset(minutes) {
  const absolute = Math.abs(minutes);
  return (minutes < 0 ? '-' : '+') + digits(Math.floor(absolute / 60)) + ':' + digits(absolute % 60);
}

function zonedTime(instant, requested, options) {
  let zone = requested;
  let fallback = false;
  let formatter;
  const fields = {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    hourCycle: 'h23', timeZoneName: 'short',
  };
  try {
    formatter = new Intl.DateTimeFormat('en-GB', { ...fields, timeZone: zone === 'device' ? undefined : zone });
  } catch {
    fallback = true;
    zone = 'device';
    formatter = new Intl.DateTimeFormat('en-GB', fields);
  }
  const parts = Object.fromEntries(formatter.formatToParts(instant).map(part => [part.type, part.value]));
  const hour = Number(parts.hour) % 24;
  const minute = Number(parts.minute);
  const local = Date.UTC(+parts.year, +parts.month - 1, +parts.day, hour, minute);
  const offset = (local - Math.floor(+instant / 60000) * 60000) / 60000;
  const calendar = dateNames.formatToParts(new Date(local));
  const date = Object.fromEntries(calendar.map(part => [part.type, part.value]));
  const clockHour = options.format === '12h' ? hour % 12 || 12 : hour;
  const city = formatter.resolvedOptions().timeZone.split('/').pop().replace(/_/g, ' ').toUpperCase();
  return {
    hour: options.leadingZero ? digits(clockHour) : String(clockHour),
    minute, minutes: digits(minute), offset, offsetText: formatOffset(offset), city,
    period: options.format === '12h' && options.showAMPM ? (hour < 12 ? 'AM' : 'PM') : '',
    zone: fallback ? 'LOCAL*' : zone === 'device' ? 'LOCAL' : (parts.timeZoneName || city).toUpperCase(),
    fallback,
    date: (date.weekday + ' / ' + date.day + ' ' + date.month).toUpperCase(),
  };
}

function clockModel(instant, options) {
  const primary = zonedTime(instant, options.timezone, options);
  const secondary = options.layout === 'dual' ? zonedTime(instant, options.secondaryTimezone, options) : null;
  return {
    primary, secondary,
    difference: secondary ? formatOffset(secondary.offset - primary.offset) : '',
    refresh: new Date((Math.floor(+instant / 60000) + 1) * 60000),
  };
}

module.exports = { zonedTime, clockModel };
