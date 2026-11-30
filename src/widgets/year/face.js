const { renderFace } = require('../../rendering/overrides');
const { yearDrawing, weekCells } = require('./components');
const { percentage } = require('../../core/year-calendar');
const { original: originalTokens } = require('./config');

function renderYear(o, m, width, height, density = 2) {
  return renderFace('year', o, m, width, height, density,
    () => renderDefault(o, m, width, height, density));
}

function renderDefault(o, m, width, height, density = 2) {
  const original = o.theme?.tokens ?? originalTokens;
  const d = yearDrawing(o, m, width, height, density);
  const { text, light, rule, rectangle, grid, day, rings, numerals, segment, hourglass, accent, mono, physicalPixel } = d;
  const pure = o.pureDisplay && ['epoch', 'epoch-mini', 'almanac', 'chronicle', 'chapters', 'sand'].includes(o.layout);
  const header = o.showHeader && !pure;
  const footer = o.showFooter && !pure;
  const year = o.showYear ? String(m.year) : '';
  const heading = prefix => [prefix, year].filter(Boolean).join(' / ');
  const date = m.months[m.month - 1].label + ' ' + m.day;
  const future = o.remainingMode === 'include-today' ? m.daysIncludingToday : m.futureDays;
  const futureLabel = o.remainingMode === 'include-today' ? 'DAYS INCLUDING TODAY' : 'FUTURE DAYS';
  const remaining = future + ' ' + futureLabel;
  const percentageLabel = percentage(m.fraction, o.percentagePrecision);
  const hero = percentage(m.fraction, o.heroPrecision);
  const center = (metric, x, y, w, size) => {
    const value = metric === 'day-number' ? m.dayOfYear : metric === 'remaining' ? future : hero;
    light(value, x, y, w, size, 'center');
  };
  const noHeader = header ? 0 : -7;
  const noFooter = footer ? 0 : 7;
  const shift = noHeader + noFooter;

  const layouts = {
    epoch() {
      if (header) {
        text([year, 'THE YEAR'].filter(Boolean).join(' / '), 20, 13, 170);
        if (o.showDayNumber) light('DAY ' + m.dayOfYear + ' / ' + m.totalDays, 187, 13, 131, 9, 'right');
      }
      grid(19.5, 35 + shift, 37, m.totalDays, 6.53, 8.1, 8.1);
      if (footer) {
        rule(20, 123, 298);
        if (o.showPercentage) light(percentageLabel, 20, 132, 112, 14);
        if (o.showRemainingDays) text(remaining, 136, 135, 182, 9, 'right');
      }
    },
    odyssey() {
      if (header) text(heading('ANNUAL CYCLE'), 20, 13, 180);
      const mid = header ? 86 : 79;
      rings(81, mid);
      center(o.centerMetric, 36, mid - 20, 90, 23);
      const label = o.centerMetric === 'day-number' ? 'DAY OF YEAR' :
        o.centerMetric === 'remaining' ? futureLabel : 'YEAR COMPLETE';
      if (footer) text(label, 36, mid + 8, 90, 8, 'center');
      rule(158, 29 + shift, physicalPixel, 112);
      if (o.showPercentage) numerals(hero, 173, 34 + shift, 145, 67, 6.94);
      if (footer) {
        if (o.showPercentage) text('YEAR COMPLETE', 178, 110, 137, 8);
        if (o.showRemainingDays) light(remaining, 178, 128, 140, 9);
      }
    },
    almanac() {
      if (header) {
        text([year, 'MONTHLY OVERVIEW'].filter(Boolean).join(' / '), 20, 12, 233);
        if (o.showDayNumber) light(m.month + ' / 12', 258, 12, 60, 9, 'right');
      }
      m.months.forEach((month, i) => {
        const x = 20 + i % 6 * 50;
        const y = 29 + Math.floor(i / 6) * 54 + shift;
        if (o.showMonthLabels) text(month.label, x, y, 44, 8, 'left',
          month.active && o.highlightCurrentMonth ? accent : original.secondary);
        grid(x, y + (o.showMonthLabels ? 13 : 7), 7, month.length, 4.68, 5.8, 5.8, month.start);
      });
      if (footer) {
        rule(20, 130, 298);
        if (o.showCompletedMonths) light(m.completedMonths + ' MONTHS COMPLETE', 20, 136, 187, 9);
        if (o.showDate) text(date, 210, 136, 108, 9, 'right');
      }
    },
    meridian() {
      if (header) {
        text('ANNUAL PROGRESS', 20, 14, 220);
        text(year, 245, 14, 73, 9, 'right');
      }
      if (o.showPercentage) numerals(hero, 19, 32 + shift, 151, 78, 8.23);
      if (footer) {
        if (o.showCompletedDays) {
          text('COMPLETED', 179, 35, 139, 8, 'right');
          light(m.completedDays + ' DAYS', 178, 48, 140, 19, 'right');
        }
        if (o.showRemainingDays) {
          text(o.remainingMode === 'include-today' ? 'INCLUDING TODAY' : 'AFTER TODAY', 178, 76, 140, 8, 'right');
          light(future + ' DAYS', 178, 88, 140, 13, 'right');
        }
      }
      if (o.showMonthStrip) m.months.forEach((month, i) => {
        const x = 20 + i * 25;
        segment(x, 122 + noFooter, 22, 10, month.fraction, month.active && o.highlightCurrentMonth ? accent : mono);
        if (o.showMonthLabels) text(month.label[0], x, 138 + (footer ? 0 : 3), 22, 7, 'center');
      });
    },
    chronicle() {
      if (header) {
        text([year, 'WEEK BY WEEK'].filter(Boolean).join(' / '), 18, 12, 210);
        if (o.showWeekNumber) text(m.weekStart === 'monday'
          ? 'WEEK ' + m.isoWeek + (m.isoYear !== m.year ? ' / ' + m.isoYear : '') : 'SUN START',
        230, 12, 88, 8, 'right');
      }
      const x = o.showWeekdayLabels ? 30 : 20;
      const pitch = (318 - x) / m.weekColumns;
      const top = 45 + shift;
      const ledWidth = Math.min(4.35, pitch - 0.7);
      if (o.highlightCurrentWeek) {
        const col = Math.floor((m.completedDays + m.offset) / 7);
        for (const y of [top - 2, top + 6 * 9.8 + 8.4]) {
          rectangle(x + col * pitch, y, ledWidth, physicalPixel, accent);
        }
      }
      weekCells(m.totalDays, m.offset).forEach(cell =>
        day(cell.index, x + cell.col * pitch, top + cell.row * 9.8, ledWidth, 7.2, 0.2));
      if (o.showMonthLabels) {
        m.months.forEach(month => {
          const col = Math.floor((month.start + m.offset) / 7);
          text(month.label, x + col * pitch, top - 12, 19, 7, 'left',
            month.active && o.highlightCurrentMonth ? accent : original.secondary);
        });
      }
      if (o.showWeekdayLabels) {
        const labels = m.weekStart === 'monday' ? 'MTWTFSS' : 'SMTWTFS';
        Array.from(labels).forEach((mark, i) => text(mark, 18, top + i * 9.8, 9, 7));
      }
      if (footer) {
        rule(18, 122, 300);
        if (o.showCompletedDays) light(m.completedDays + ' / ' + m.totalDays + ' DAYS', 18, 132, 185, 9);
        if (o.showPercentage) text(percentageLabel, 204, 132, 114, 9, 'right');
      }
    },
    hourglass() {
      if (header) text([year, 'TIME REMAINING'].filter(Boolean).join(' / '), 20, 13, 240);
      hourglass(32, 32 + shift, 96, 105);
      rule(150, 30 + shift, physicalPixel, 110);
      if (o.showRemainingDays) {
        numerals(future, 166, 34 + shift, 151, 77, 7.66);
        if (footer) {
          light(o.remainingMode === 'include-today' ? 'DAYS INCLUDING TODAY' : 'DAYS AFTER TODAY', 173, 115, 145, 9);
          text('UNTIL THE YEAR ENDS', 173, 134, 145, 8);
        }
      }
    },
    'epoch-mini'() {
      if (header) {
        text(year, 14, 14, 62, 10);
        if (o.showPercentage) light(percentageLabel, 75, 14, 69, 9, 'right');
      }
      grid(14.9, 34 + shift, 21, m.totalDays, 4.15, 6.2, 5.35);
      if (footer) {
        rule(14, 132, 130);
        if (o.showRemainingDays) light(remaining, 14, 138, 130, 8.5);
      }
    },
    'orbit-year'() {
      rings(79, 79);
      if (header) text(year, 37, 47, 84, 9, 'center');
      center(o.centerMetric, 37, header ? 63 : 59, 84, 31);
      if (footer && o.showDayNumber) text('DAY ' + m.dayOfYear, 37, 103, 84, 8, 'center');
    },
    percent() {
      if (header) text(heading('YEAR'), 14, 14, 130);
      if (o.showPercentage) numerals(hero, 15, 35 + shift, 128, 74, 7.5);
      if (o.showProgressBar) {
        const filled = m.fraction * 25;
        for (let i = 0; i < 25; i++) {
          const level = o.allowPartialSegments ? Math.max(0, Math.min(1, filled - i)) : Number(i < Math.floor(filled));
          segment(14 + i * 5.2, 119 + noFooter, 4.23, 7, level);
        }
      }
      if (footer) light('YEAR COMPLETE', 14, 136, 130, 8, 'center');
    },
    countdown() {
      if (header) text(o.remainingMode === 'include-today' ? 'INCLUDING TODAY' : 'AFTER TODAY', 14, 14, 130);
      if (o.showRemainingDays) numerals(future, 14, 35 + shift, 130, 79, 8.47);
      if (footer) {
        rule(14, 120, 130);
        light(year ? 'DAYS OF ' + year : 'DAYS', 14, 134, 130, 10, 'center');
      }
    },
    chapters() {
      if (header) text([year, 'CHAPTERS'].filter(Boolean).join(' / '), 14, 14, 130);
      m.months.forEach((month, i) => {
        const x = 14.75 + i % 4 * 33.5;
        const y = 34 + Math.floor(i / 4) * 30 + shift;
        const complete = month.fraction === 1;
        const marked = month.active && o.highlightCurrentMonth;
        if (complete || marked || o.showInactivePixels) {
          if (marked) rectangle(x - 0.7, y - 0.7, 29.4, 21.4, accent, 1, 3.5);
          rectangle(x, y, 28, 20, complete ? mono : marked ? '#282333' : original.inactive,
            complete ? o.brightness : 1, 3);
        }
        if (o.showMonthLabels) text(month.label, x, y + 4, 28, 7.5, 'center',
          complete && o.brightness >= 0.45 && mono !== '#000000' ? original.background : marked ? accent : original.secondary);
        if (month.active && o.showMonthProgress) segment(x + 3, y + 15, 22, 3, month.fraction, accent);
      });
      if (footer && o.showCompletedMonths) {
        rule(14, 127, 130);
        light(m.completedMonths + ' OF 12 COMPLETE', 14, 137, 130, 8, 'center');
      }
    },
    sand() {
      if (header) text(heading('TIME'), 14, 12, 130, 9, 'center');
      hourglass(pure ? 35 : 42, pure ? 17 : 29 + shift, pure ? 88 : 74, pure ? 123 : 97);
      if (footer && o.showRemainingDays) light(remaining, 10, 137, 138, 10, 'center');
    },
  };

  layouts[o.layout]();
  if (m.timezoneFallback) text('TIMEZONE: DEVICE', o.family === 'small' ? 65 : 228, 148, 83, 6, 'right', original.dim);
  return d.commands();
}

module.exports = { renderYear };
