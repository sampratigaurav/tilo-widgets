const dayMs = 86400000;
const monthNames = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
const leap = year => year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
const monthLengths = year => [31, leap(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function utc(year, month, day) {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return +date;
}

function calendar(year, month, day, weekStart = 'monday') {
  const lengths = monthLengths(year);
  if (!Number.isInteger(year) || year < 1 || year > 9999 || !Number.isInteger(month) || month < 1 || month > 12 ||
      !Number.isInteger(day) || day < 1 || day > lengths[month - 1]) {
    throw new RangeError('Invalid Gregorian date');
  }
  const totalDays = leap(year) ? 366 : 365;
  const completedDays = (utc(year, month, day) - utc(year, 1, 1)) / dayMs;
  const firstWeekday = new Date(utc(year, 1, 1)).getUTCDay();
  const offset = (firstWeekday + (weekStart === 'sunday' ? 0 : 6)) % 7;
  const weekday = (completedDays + offset) % 7;
  const current = utc(year, month, day);
  const thursday = current + (3 - ((new Date(current).getUTCDay() + 6) % 7)) * dayMs;
  const isoYear = new Date(thursday).getUTCFullYear();
  const isoWeek = 1 + Math.floor((thursday - utc(isoYear, 1, 1)) / (7 * dayMs));
  let start = 0;
  const months = lengths.map((length, index) => {
    const result = {
      length, start, label: monthNames[index], active: index === month - 1,
      fraction: Math.min(1, Math.max(0, (completedDays - start) / length)),
    };
    start += length;
    return result;
  });
  return {
    year, month, day, months, totalDays, completedDays, dayOfYear: completedDays + 1,
    futureDays: totalDays - completedDays - 1, daysIncludingToday: totalDays - completedDays,
    fraction: completedDays / totalDays, completedMonths: month - 1, isLeapYear: leap(year),
    monthProgress: months[month - 1].fraction, weekStart, offset, weekday, isoWeek, isoYear,
    weekColumns: Math.ceil((offset + totalDays) / 7),
  };
}

function percentage(fraction, precision = 0) {
  const factor = 10 ** precision;
  const rounded = Math.max(0, Math.round(fraction * 100 * factor));
  const value = Math.min(fraction < 1 ? 100 * factor - 1 : 100 * factor, rounded) / factor;
  return value.toFixed(precision) + '%';
}

function yearAt(now, options) {
  const local = () => [now.getFullYear(), now.getMonth() + 1, now.getDate()];
  let formatter;
  if (options.timezone !== 'device') {
    try {
      formatter = new Intl.DateTimeFormat('en-GB', {
        timeZone: options.timezone, calendar: 'gregory', year: 'numeric', month: 'numeric', day: 'numeric',
      });
    } catch {
      // Invalid fixed zones fall back to the device calendar.
    }
  }
  const fieldsAt = instant => {
    const fields = Object.fromEntries(formatter.formatToParts(instant).map(part => [part.type, part.value]));
    return [Number(fields.year), Number(fields.month), Number(fields.day)];
  };
  const model = calendar(...(formatter ? fieldsAt(now) : local()), options.weekStart);
  const localMidnight = new Date(now);
  localMidnight.setHours(24, 0, 0, 0);
  let refresh = localMidnight;
  if (formatter) {
    const current = model.day + '/' + model.month + '/' + model.year;
    const sameDay = instant => fieldsAt(instant).reverse().join('/') === current;
    let left = +now;
    let right = left + 3600000;
    while (sameDay(right)) {
      left = right;
      right += 3600000;
    }
    while (right - left > 1) {
      const middle = Math.floor((left + right) / 2);
      if (sameDay(middle)) left = middle;
      else right = middle;
    }
    refresh = new Date(right);
  }
  return { ...model, refresh, timezoneFallback: options.timezone !== 'device' && !formatter };
}

module.exports = { calendar, monthLengths, leap, percentage, yearAt };
