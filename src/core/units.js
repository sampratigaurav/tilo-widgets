const minute = 60000;
const day = 1440 * minute;
const clamp = value => Math.max(0, Math.min(1, value));

module.exports = { minute, day, clamp };
