// Static override allowlist. The compatibility test checks it against the layout registries.
module.exports = Object.freeze({
  clock: Object.freeze(["signature", "orbit", "timeline", "dual", "stack", "compact", "orbit-mini", "modular"]),
  weather: Object.freeze(["atmos", "forecast", "thermal", "rain-radar", "solstice", "observatory", "atmos-mini", "sky", "rain-gauge", "horizon"]),
  year: Object.freeze(["epoch", "odyssey", "almanac", "meridian", "chronicle", "hourglass", "epoch-mini", "orbit-year", "percent", "countdown", "chapters", "sand"]),
  battery: Object.freeze(["power", "reactor", "cell", "voltage", "dynamo", "reserve", "power-mini", "core", "cell-mini", "cartridge", "bolt", "stack"]),
  github: Object.freeze(["commit", "streak", "pulse", "terminal-core", "orbit-code", "repository", "signal", "observatory", "chronicle", "command-center", "atlas", "repository-hub", "discipline"]),
  calendar: Object.freeze(["date", "pocket", "mosaic-mini", "next", "week-mini", "load-mini", "signature", "agenda", "timeline", "mosaic", "weekline", "horizon", "command", "planner", "chronicle", "rhythm", "orbit", "observatory"]),
  day: Object.freeze(["continuum", "meridian", "hourglass", "horizon", "duality", "awake", "grid-144", "pulse", "percent", "orbit-mini", "mosaic-mini", "remaining", "sand", "awake-mini", "stack", "quadrant"]),
  moon: Object.freeze(["luna", "orbital", "phases", "terminator", "selene", "eclipse", "lunation", "observatory", "luna-mini", "crescent", "orbit-mini", "phase-mini", "full-moon", "lunar-age", "halo", "monolith"]),
  countdown: Object.freeze(["epoch", "journey", "orbit", "hourglass", "chronos", "horizon", "milestone", "timeline", "since", "duality", "days", "orbit-mini", "mosaic", "sand", "moment", "since-mini", "stack", "deadline", "observatory", "atlas", "calendar", "command-center", "chronicle", "momentum"]),
  life: Object.freeze(["age", "years-mini", "orbit-mini", "days-lived", "weeks-lived", "chapter", "birthday", "mosaic", "decade-mini", "moment", "existence", "years", "months", "decades", "orbit", "journey", "perspective", "birthdays", "chapters", "continuum", "now", "duality", "life-calendar", "atlas", "century", "chronicle", "decades-dashboard", "eternity", "seasons", "reflection"]),
});
