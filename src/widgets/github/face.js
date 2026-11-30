const { renderFace } = require('../../rendering/overrides');
const { drawing } = require('../../rendering/drawing');
const { resolveGlyphs } = require('../../typography/glyphs');
const { icons } = require('./icons');
const { palettes, metrics, original: originalTokens } = require('./config');
const { weekday, months, formatDay, intensity, chartScale, stats } = require('./calendar');

const green = '#74FF98';
const amber = '#FFB45E';
const red = '#FF7373';
const selection = '#C7B5FF';
const future = '#333333';
const missing = '---';
const dt = ['000','000','000','111','000','000','000'];
const fmt = n => n == null ? missing : n.toLocaleString('en-US');
const bounded = (n, lower, config, suffix = '') => n == null ? missing :
  (lower && config.showLowerBoundIndicator ? '≥' : '') + fmt(n) + suffix;
const age = (row, now) => row?.at == null ? '' :
  (row.state === 'stale' ? 'STALE' : row.state === 'cached' ? 'CACHED' : 'DATA SYNC') +
    ' / ' + Math.max(0,Math.floor((now-row.at)/60000)) + ' MIN AGO';

function composition(o, m, width, height, density) {
  return renderFace('github', o, m, width, height, density,
    () => renderDefault(o, m, width, height, density));
}

function renderDefault(o, m, width, height, density) {
  const original = o.theme?.tokens ?? originalTokens;
  const glyphs = resolveGlyphs(o);
  const d = drawing(o,width,height,density);
  const { led, rectangle, label, rule, physicalPixel } = d;
  const scale = palettes[o.palette];
  // Intermediate levels retain the approved contribution-data encoding.
  const colors = [original.inactive, ...scale.slice(1,4), o.color];
  const [W,H] = o.referenceSize;
  const head = o.showHeader && !o.pureDisplay;
  const foot = o.showFooter && !o.pureDisplay;
  const pulse = (x,y,w,h,level,color,glow) => led(x,y,w,h,level,Math.min(w,h)*o.roundness,color,
    o.glow * (o.reduceDenseGridGlow ? glow : 1));
  const text = (s,x,y,w,size=9,align='left',color=original.secondary) => label(String(s ?? ''),x,y,w,size,align,color);
  const light = (s,x,y,w,size=12,align='left',color=o.color) => text(s,x,y,w,size,align,color);
  const header = title => {
    if (head) text(title + ' / GITHUB',20,14,207,9);
    if (head && m.demo) text('DEMO',252,14,66,8,'right');
    else if (head && o.showDataFreshness && H > 200) text(m.freshness,226,14,92,7,'right');
  };
  const user = m.profile?.username || o.username || (m.demo ? 'developer' : '');
  const handle = o.showUsername && user ? '@' + user : '';
  const profileValue = key => {
    const values = {
      'annual-contributions': (m.active.complete ? '' : m.active.total == null ? '' : '≥') + fmt(m.active.total),
      'public-repositories': fmt(m.profile?.publicRepositories), followers:fmt(m.profile?.followers), following:fmt(m.profile?.following),
      'current-streak': bounded(m.runs.current,m.runs.currentLower,o,'D'),
      'longest-streak': bounded(m.runs.longest,m.runs.longestLower,o,'D'),
      today: fmt(m.runs.todayCount), 'active-days': fmt(m.active.active),
      'active-rate': m.active.rate == null ? missing : m.active.rate.toFixed(1) + '%',
    };
    if ((key === 'public-repositories' && !o.showPublicRepositories) || (key === 'followers' && !o.showFollowers) ||
        (key === 'following' && !o.showFollowing) || (key === 'today' && !o.showToday) ||
        (key === 'longest-streak' && !o.showLongestStreak) || (key === 'annual-contributions' && !o.showTotalContributions)) return '';
    return values[key];
  };
  const todayColor = m.runs.todayCount === null ? amber : m.runs.todayCount > 0 ? green : amber;
  const headerTotal = (sections = m.active) => sections.total == null ? missing : (sections.complete ? '' : '≥') + fmt(sections.total);

  function bitmap(rows,x,y,s,color,multiplier) {
    rows.forEach((row,r) => Array.from(row).forEach((value,c) => pulse(x+c*s*1.24,y+r*s*1.24,s,s,Number(value),color,multiplier)));
  }
  function numerals(string,x,y,w,h,max,lower=false) {
    const value = String(string).replace(/[^\d-]/g,'');
    const maps = Array.from(value,c => glyphs[c] || dt);
    const widths = maps.map(rows => (rows[0].length-1)*1.24+1);
    const nativePrefix = lower && o.showLowerBoundIndicator ? 14 : 0;
    const sum = widths.reduce((a,b) => a+b,0) + (maps.length-1)*1.48;
    const s = Math.min(max,(w-nativePrefix)/sum,h/8.44);
    let start = x+(w-s*sum-nativePrefix)/2;
    const top = y+(h-8.44*s)/2;
    if (nativePrefix) { light('≥',start,top+2.7*s,nativePrefix,13); start += nativePrefix; }
    maps.forEach((rows,i) => { bitmap(rows,start,top,s,o.color,1); start += (widths[i]+1.48)*s; });
  }
  function outlined(x,y,w,h,color,small=false) {
    const edge = Math.min(Math.min(w,h)/3,physicalPixel);
    rectangle(x,y,w,h,color,1,Math.min(w,h)*o.roundness);
    if (w > 2*edge && h > 2*edge) rectangle(x+edge,y+edge,w-2*edge,h-2*edge,original.background,1,0);
    if (small && w >= 2.5 && h >= 2.5) {
      rectangle(x+w/2-edge/2,y+h/2-edge/2,edge,edge,color);
    }
  }
  function dayDot(day,x,y,w,h,multi,binary=false) {
    const level = intensity(day,binary ? {...o,intensityMode:'binary'} : o);
    if (day.kind === 'future' && !o.showFutureDates) return;
    const today = day.date === m.anchor && o.highlightToday && !day.kind.includes('future');
    const core = () => {
      if (level === 0) pulse(x,y,w,h,0,colors[0],0);
      else if (level !== null) pulse(x,y,w,h,Math.max(1,0.58/o.brightness),colors[level],multi);
      else outlined(x,y,w,h,day.kind === 'future' ? future : amber,day.kind === 'missing');
    };
    if (today && Math.min(w,h) < 2.5) {
      pulse(x,y,w,h,1,level === null ? amber : green,0.8);
    } else if (today) {
      const edge = physicalPixel;
      rectangle(x,y,w,h,level === null ? amber : green,1,Math.min(w,h)*o.roundness);
      const fill = level === null || level === 0 ? original.inactive : colors[level];
      rectangle(x+edge,y+edge,w-edge*2,h-edge*2,fill,1,0);
    } else core();
  }
  function calendar(x,y,w,h) {
    const days = m.days;
    if (!days.length) return;
    const offset = (weekday(days[0].date) + (o.weekStart === 'monday' ? 6 : 0)) % 7;
    const cols = Math.ceil((offset+days.length)/7);
    const dx = w/cols;
    const dy = h/7;
    let last = '';
    let lastLabelX = -Infinity;
    days.forEach((day,i) => {
      const j = i + offset;
      const px = x+Math.floor(j/7)*dx;
      const py = y+(j%7)*dy;
      dayDot(day,px,py,dx*0.81,dy*0.82,0.15);
      const month = day.date.slice(0,7);
      if (o.showMonthLabels && month !== last && px - lastLabelX >= 19 && (!o.pureDisplay || head)) {
        text(months[Number(month.slice(5))-1],px,y-14,18,7);
        lastLabelX = px;
      }
      last = month;
    });
  }
  function histogram(days,x,y,w,h,scaleLabels=false) {
    const max = chartScale(days);
    const dx = w/days.length;
    const dy = h/10;
    days.forEach((day,i) => {
      const px = x+i*dx;
      const dw = dx*0.72;
      if (day.kind !== 'known') {
        outlined(px,y+h-dy,dw,dy*0.64,amber,true);
        return;
      }
      const filled = day.count*10/max;
      for (let j=0;j<10;j++) {
        const amount = Math.max(0,Math.min(1,(o.partialSegments ? filled : Math.floor(filled))-j));
        const py = y+h-(j+1)*dy;
        const labelToday = day.date === m.anchor && o.highlightToday;
        if (amount < 1) pulse(px,py,dw,dy*0.67,0,o.color,0);
        if (amount > 0) {
          const hh = Math.max(physicalPixel,dy*0.67*amount);
          pulse(px,py+dy*0.67-hh,dw,hh,1,labelToday ? green : o.color,0.3);
        }
      }
    });
    if (scaleLabels) {
      text(max,18,y-1,20,7);
      text(Math.round(max/2),18,y+h/2-3,20,7);
      text('0',18,y+h-11,20,7);
    }
  }
  function history(count,cols,x,y,pitch,dot) {
    m.recent(count).forEach((day,i) => dayDot(day,x+(i%cols)*pitch,y+Math.floor(i/cols)*(dot+4),
      dot,dot,0.35,true));
  }
  function orbit(x,y,radii,size) {
    const points = orbitPoints(m.days.length,x,y,radii,size);
    points.forEach((point,i) => dayDot(m.days[i],point.x-point.s/2,point.y-point.s/2,point.s,point.s,0.2));
  }
  function legend(x,y) {
    if (!o.showIntensityLegend) return;
    colors.forEach((color,i) => rectangle(x+i*12,y,8,8,color,1,1.2));
  }
  function tile(key,x,y,w,h,box=false) {
    if (box) {
      rectangle(x,y,w,h,original.divider,1,6);
      rectangle(x+0.7,y+0.7,w-1.4,h-1.4,'#101010',1,5.4);
    }
    const pad = box ? 10 : 0;
    const v = profileValue(key);
    if (v) {
      text(metrics[key],x+pad,y+5,w-2*pad,8);
      light(v,x+pad,y+17,w-2*pad,box ? 23 : 20);
    }
  }
  function goal(y) {
    const stats = m.goalStats;
    const current = stats?.complete ? stats.total : null;
    text('CALENDAR-YEAR GOAL',20,y,161,7);
    light(current == null ? missing : fmt(current)+' / '+fmt(o.goal.annual)+'  '+(100*current/o.goal.annual).toFixed(1)+'%',
      158,y,160,8,'right');
    for (let i=0;i<30;i++) {
      const p = current !== null ? Math.max(0,Math.min(1,current*30/o.goal.annual-i)) : 0;
      const x = 20+i*10;
      if (o.showInactivePixels) rectangle(x,y+13,8,4,original.inactive,1,0.8);
      if (p > 0) rectangle(x,y+13,Math.max(physicalPixel,8*p),4,selection,o.brightness,0.8);
    }
  }

  function repoCard(row,x,y,w,h,box) {
    const item = row?.value;
    if (box) {
      rectangle(x,y,w,h,original.divider,1,7);
      rectangle(x+0.7,y+0.7,w-1.4,h-1.4,'#101010',1,6.3);
    }
    const pad = box ? 10 : 0;
    const lx = x+pad;
    const wide = w-2*pad;
    light(item?.name || row?.name?.split('/')[1] || 'SELECT A REPOSITORY',lx,y+4,wide,box ? 16 : 23);
    const meta = [o.showLanguage && item?.language,item?.visibility,item?.archived ? 'archived' : ''].filter(Boolean).join(' / ');
    text(meta.toUpperCase(),lx,y+(box ? 24 : 33),wide,8);
    const cards = [['STARS',item?.stars,o.showStars],['FORKS',item?.forks,o.showForks],['OPEN ISSUES',item?.openIssues,o.showOpenIssues]]
      .filter(card => card[2]);
    const spacing = wide/Math.max(1,cards.length);
    cards.forEach(([label,value],i) => {
      text(label,lx+i*spacing,y+(box ? 40 : 50),spacing-4,8);
      light(fmt(value),lx+i*spacing,y+(box ? 52 : 62),spacing-4,box ? 18 : 25);
    });
    if (o.showDataFreshness && box && h >= 89 && row?.state === 'stale') text('STALE',lx,y+h-13,wide,7,'right',amber);
  }

  const layouts = {
    commit() {
      header('COMMIT');
      if (head && !m.demo) text(handle,228,14,90,8,'right');
      calendar(24,o.pureDisplay ? 30 : 48,291,o.pureDisplay ? 98 : 62);
      if (foot) {
        rule(20,117,298);
        if (o.showTotalContributions) {
          light(headerTotal(),20,126,102,20);
          text('CONTRIBUTIONS',123,135,111,8);
        }
        legend(257,133);
      }
    },
    streak() {
      header('STREAK');
      numerals(m.runs.current ?? missing,18,32,137,83,8.47,m.runs.currentLower);
      rule(163,29,physicalPixel,109);
      if (o.showLongestStreak) {
        text('LONGEST / PERIOD',178,35,139,8);
        light(bounded(m.runs.longest,m.runs.longestLower,o,' DAYS'),178,49,139,22);
      }
      history(28,14,178,83,10,7);
      if (foot) {
        text('DAY STREAK',20,134,134,8);
        if (o.showToday) text(m.runs.todayStatus,178,134,141,8,'left',todayColor);
      }
    },
    pulse() {
      header('PULSE');
      const days = m.recent(o.periodDays);
      if (head && o.showTotalContributions) light(headerTotal(stats(days))+' TOTAL',219,14,99,9,'right');
      histogram(days,39,38,279,86,true);
      if (foot) {
        text(formatDay(days[0].date),39,126,92,7);
        text(formatDay(days.at(-1).date),242,126,76,7,'right');
        text('DAILY CONTRIBUTIONS',20,142,184,7);
        if (o.showToday) text('TODAY / '+fmt(m.runs.todayCount),222,142,96,7,'right',todayColor);
      }
    },
    'terminal-core'() {
      header('TERMINAL CORE');
      light(handle,20,31,298,19);
      rule(20,57,298);
      rule(166,64,physicalPixel,79);
      o.modules.forEach((key,i) => tile(key,20+(i%2)*157,64+Math.floor(i/2)*41,139,38));
    },
    'orbit-code'() {
      header('ORBIT CODE');
      orbit(o.pureDisplay ? 169 : 81,82,[38,47,56],1.7);
      if (!o.pureDisplay) {
        light(fmt(m.active.active),42,66,78,21,'center');
        text('ACTIVE DAYS',42,92,78,7,'center');
        rule(153,34,physicalPixel,104);
        if (o.showTotalContributions) {
          light(headerTotal(),171,42,146,33);
          text('CONTRIBUTIONS',171,82,146,8);
        }
        light(m.active.rate == null ? missing : m.active.rate.toFixed(1)+'%',171,100,146,18);
        if (foot) text('ACTIVE-DAY RATE',171,127,146,8);
      }
    },
    repository() {
      header('REPOSITORY');
      repoCard(m.repos[0],20,31,298,99,false);
      if (foot && o.showDataFreshness) text(age(m.repos[0],m.now) || (m.demo ? 'ILLUSTRATIVE DATA' : ''),
        20,136,298,8,'left',green);
    },
    signal() {
      header('SIGNAL');
      const today = m.runs.todayCount;
      numerals(today == null ? missing : String(today).padStart(o.minimumDigits,'0'),17,34,151,86,9.11);
      rule(173,34,physicalPixel,106);
      const days = m.recent(7);
      text('LAST 7 DAYS',185,38,132,8);
      histogram(days,187,53,132,66);
      if (foot) {
        text('CONTRIBUTIONS TODAY',20,134,150,8);
        if (o.showTotalContributions) light(headerTotal(stats(days))+' / LAST 7 DAYS',185,134,133,8);
      }
    },
    observatory() {
      header('OBSERVATORY');
      light(handle,20,34,298,23);
      text('ANNUAL CONTRIBUTION ACTIVITY',20,71,298,9);
      if (o.showTotalContributions) numerals(m.active.total ?? missing,17,91,207,70,6.13,!m.active.complete && m.active.total != null);
      text('CONTRIBUTIONS',226,115,92,8);
      if (o.showToday) light(fmt(m.runs.todayCount)+' TODAY',226,132,92,8,'left',todayColor);
      calendar(20,183,298,o.goal.enabled ? 55 : 69);
      rule(20,o.goal.enabled ? 243 : 264,298);
      o.modules.forEach((key,i) => tile(key,20+(i%2)*157,(o.goal.enabled ? 250 : 268)+Math.floor(i/2)*35,137,34));
      if (o.goal.enabled) goal(326);
    },
    chronicle() {
      header('CHRONICLE');
      if (head && o.showTotalContributions) light(headerTotal(),20,39,203,33);
      if (head) text('CALENDAR YEAR / '+m.period.start.slice(0,4),178,63,140,8,'right');
      const byMonth = Array.from({length:12},()=>[]);
      m.days.forEach(day => byMonth[Number(day.date.slice(5,7))-1].push(day));
      byMonth.forEach((rows,i) => {
        const x = 20+(i%3)*100;
        const y = (o.pureDisplay ? 44 : 92)+Math.floor(i/3)*(o.pureDisplay ? 68 : 59);
        if (o.showMonthLabels && !o.pureDisplay) text(months[i],x,y,82,8,'left',
          m.anchor.slice(0,7) === m.period.start.slice(0,4)+'-'+String(i+1).padStart(2,'0') ? green : original.secondary);
        rows.forEach((day,j) => dayDot(day,x+(j%7)*10,y+13+Math.floor(j/7)*8,
          o.pureDisplay ? 8 : 7.2,6.5,0.15));
      });
      if (foot) {
        text(o.showExtraStreak ? 'CURRENT STREAK / '+bounded(m.runs.current,m.runs.currentLower,o,'D') :
          '12 MONTHS / ONE JOURNEY',20,338,211,8);
        legend(257,334);
      }
    },
    'command-center'() {
      header('COMMAND CENTER');
      light(handle,20,33,298,22);
      o.modules.forEach((key,i) => tile(key,20+(i%2)*153,67+Math.floor(i/2)*65,145,56,true));
      const featured = !!m.featured && foot;
      text('RECENT ACTIVITY / 14 DAYS',20,202,298,9);
      histogram(m.recent(14),20,224,298,o.goal.enabled ? 62 : featured ? 81 : 106);
      if (o.goal.enabled) goal(featured ? 298 : 320);
      if (featured) {
        rule(20,326,298);
        text('FEATURED PROJECT',20,334,133,8);
        light(m.repos[0]?.value?.name || m.featured.split('/')[1],151,333,167,10,'right');
      }
    },
    atlas() {
      header('ATLAS');
      orbit(169,177,[112,122,132],3.8);
      if (!o.pureDisplay) {
        if (o.showTotalContributions) {
          text('TOTAL CONTRIBUTIONS',79,111,180,9,'center');
          numerals(m.active.total ?? missing,75,133,188,67,6.37,!m.active.complete && m.active.total != null);
        }
        light(fmt(m.active.active)+' ACTIVE DAYS',79,211,180,12,'center');
        text((m.active.rate == null ? missing : m.active.rate.toFixed(1)+'%')+' ACTIVE-DAY RATE',63,236,212,8,'center');
        if (o.showExtraStreak) text('STREAK / '+bounded(m.runs.current,m.runs.currentLower,o,'D'),79,254,180,8,'center');
      }
      if (foot) {
        text(handle,20,330,145,8);
        text(m.days.length+' DAYS',188,330,130,8,'right');
      }
    },
    'repository-hub'() {
      header('REPOSITORY HUB');
      const rows = m.repos.length ? m.repos : [null];
      const h = (286-(rows.length-1)*9)/rows.length;
      rows.forEach((row,i) => repoCard(row,20,39+i*(h+9),298,h,true));
      if (foot) text('SELECTED REPOSITORIES / '+m.repos.length,20,337,298,8);
    },
    discipline() {
      header('DISCIPLINE');
      if (head && o.showAnnualTotal) text(headerTotal()+' CONTRIBUTIONS',20,30,298,8,'right');
      numerals(m.runs.current ?? missing,29,42,280,133,14.9,m.runs.currentLower);
      text('DAY STREAK',69,185,200,11,'center');
      if (o.showToday) text(m.runs.todayStatus,69,207,200,9,'center',todayColor);
      history(30,15,20,238,20,15);
      rule(20,292,298);
      if (foot) {
        if (o.showLongestStreak) tile('longest-streak',20,303,89,41);
        tile('active-days',119,303,91,41);
        text('THIS MONTH',224,308,94,8);
        light(bounded(m.monthly.active,!m.monthly.complete,o,'D'),224,320,94,20);
      }
    },
  };
  layouts[o.layout]();
  // State labels are independent of cosmetic header/footer switches.
  if (m.warning) text(m.warning,20,H-11,298,7,'center',m.warning === 'DATA UNAVAILABLE' ? red : amber);
  else if (!m.demo && o.showDataFreshness && o.layout !== 'repository' && H === 158) text(m.freshness,20,147,298,7,'right');
  if (m.demo && o.pureDisplay) text('DEMO',250,H-13,68,7,'right');
  return d.commands();
}

// The studio and native Hub share the same canvas placement and independent card regions.
function hubRegions(count) {
  count = Math.max(1,count);
  const h = (286-(count-1)*9)/count;
  return Array.from({length:count},(_,i) => ({ top:39+i*(h+9), bottom:39+i*(h+9)+h }));
}

function orbitPoints(count,cx,cy,radii,preferred) {
  const points = Array.from({length:count},(_,i) => {
    const angle = i*2*Math.PI/count-Math.PI/2;
    const r = radii[i%radii.length];
    return {x:cx+r*Math.cos(angle),y:cy+r*Math.sin(angle),s:preferred};
  });
  for (let ring=0;ring<radii.length;ring++) {
    const members = points.filter((_,i) => i % radii.length === ring);
    if (members.length < 2) continue;
    for (const [i, point] of members.entries()) {
      const adjacent = [members[(i+1)%members.length],members[(i+members.length-1)%members.length]];
      point.s = Math.min(preferred,...adjacent.map(neighbor => Math.max(Math.abs(point.x-neighbor.x),
        Math.abs(point.y-neighbor.y))*0.97));
    }
  }
  return points;
}

module.exports = { composition, hubRegions, orbitPoints, icons };
