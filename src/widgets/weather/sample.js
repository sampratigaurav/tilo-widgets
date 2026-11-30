const base = Date.parse('2026-11-29T13:45:00+05:30');
const first = Date.parse('2026-11-29T14:00:00+05:30');
const hour = 3600000;

function example({ icon = 'partly', temperature = 24, rain = 70, daylight = null } = {}) {
  const sunrise = Date.parse('2026-11-29T06:25:00+05:30');
  const sunset = Date.parse('2026-11-29T17:52:00+05:30');
  const now = daylight === null ? base : sunrise + (sunset - sunrise) * daylight / 100;
  const localHour = Math.floor((now + 5.5 * hour) / hour) * hour - 5.5 * hour + hour;
  const hourly = Array.from({ length: 26 }, (_, i) => ({
    time: (daylight === null ? first : localHour) + hour * i,
    temperature: temperature + ([1, 3, 0, -1, -2, -3, -4, -5, -5, -5, -5, -5][i % 12]),
    icon: [icon, 'sun', 'cloud', 'rain', 'rain', 'moon'][i % 6],
    precipitationProbability: i === 0 ? rain : [0, 90, 80, 50, 25, 10][i % 6],
    precipitationAmount: i < 3 ? 0.4 : 0,
  }));
  const daily = Array.from({ length: 7 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 10, 29 + i)).toISOString().slice(0, 10),
    sunrise: sunrise + 24 * hour * i + 60000 * i, sunset: sunset + 24 * hour * i,
    high: temperature + 3 + (i % 3), low: temperature - 5, uvIndexMax: 3,
    icon: [icon, 'sun', 'cloud', 'rain', 'sun', 'partly', 'storm'][i],
  }));
  const current = { time: now - 60000, temperature, feelsLike: temperature + 2, icon,
    isDay: !['moon', 'partly-night'].includes(icon), humidity: 65, cloudCover: 50,
    windSpeed: 12, windDirection: 45, windGusts: 19, pressure: 1013, visibility: 8200 };
  const model = { location: { name: 'Bengaluru', timezone: 'Asia/Kolkata' }, current, hourly, daily,
    fetchedAt: now, state: 'fresh', illustrative: true };
  return { now, model };
}
module.exports = { example };
