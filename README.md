# Tilo Widgets

![Tilo Widgets](brand/repository-banner.png)

DOT / tilo Original is a collection of dot-matrix Home Screen widgets for Scriptable on iPhone.

## Install Tilo Original on iPhone

1. Install Scriptable. Choose an Original widget below and copy the entire standalone script into a new Scriptable script.
2. Run it once in the app to preview it and complete any setup described in the category guide.
3. Add a Scriptable widget to the Home Screen in a size supported by that layout. Long-press it, tap **Edit Widget**, and select your script.
4. To customize it, download the matching Studio HTML file and open it in a browser. Copy its configuration JSON into the widget’s **Parameter** field. The category guide explains settings that also require in-app setup.

## Original Clock

Stage 3.1 adds eight clock layouts for Small and Medium. Use the [standalone Original Clock](dist/Tilo-Clock.js), configure it with the [offline Clock Studio](dist/Clock-Studio.html), and follow the [Original Clock guide](docs/original-clock.md). The Phase 1 section below links to the legacy Clock for existing setups and Large widgets.

## Original Weather

Stage 3.2 adds ten Small and Medium weather layouts. Get the [standalone Original Weather script](dist/Tilo-Weather.js), open the [offline Weather Studio](dist/Weather-Studio.html), or read the [Original Weather guide](docs/original-weather.md). This candidate uses Open-Meteo for non-commercial testing.

## Original Year

Stage 3.3 adds twelve offline Small and Medium calendar-year layouts. Get the [standalone Original Year script](dist/Tilo-Year.js), open the [Year Studio](dist/Year-Studio.html), or read the [Original Year guide](docs/original-year.md). The Phase 1 Year Progress script remains in the Phase 1 section below.

## Original Battery

Stage 3.4 adds twelve offline Small and Medium battery layouts. Get the [standalone Original Battery script](dist/Tilo-Battery.js), open the [Battery Studio](dist/Battery-Studio.html), or read the [Original Battery guide](docs/original-battery.md). The Phase 1 Battery script remains in the Phase 1 section below.

## Original GitHub

Stage 3.5 adds thirteen Medium and Large GitHub layouts. Get the [standalone Original GitHub script](dist/Tilo-GitHub.js), open the [offline GitHub Studio](dist/GitHub-Studio.html), or read the [Original GitHub guide](docs/original-github.md) for public repository setup and Keychain authentication.

## Original Calendar

Stage 3.6 adds eighteen Small, Medium and Large calendar layouts. Get the [standalone Original Calendar script](dist/Tilo-Calendar.js), open the [offline Calendar Studio](dist/Calendar-Studio.html), or read the [Original Calendar guide](docs/original-calendar.md) for setup, permissions and privacy.

## Original Day

Stage 3.7 adds sixteen Small and Medium layouts for full-day and personal-window progress. Install the [standalone Original Day script](dist/Tilo-Day.js), open the [offline Day Studio](dist/Day-Studio.html), or read the [Original Day guide](docs/original-day.md).

## Original Moon

Stage 3.8 adds sixteen Small and Medium lunar layouts with offline astronomy. Install the [standalone Original Moon script](dist/Tilo-Moon.js), open the [offline Moon Studio](dist/Moon-Studio.html), or read the [Original Moon guide](docs/original-moon.md).

## Original Countdown

Stage 3.9 adds 24 Small, Medium and Large layouts with local events, recurrence, groups and manual milestones. Install the [standalone Original Countdown script](dist/Tilo-Countdown.js), open the [offline Countdown Studio](dist/Countdown-Studio.html), or read the [Original Countdown guide](docs/original-countdown.md).

## Original Life

Stage 3.10 adds 30 Small, Medium and Large layouts for civil age, birthdays, milestones and explicitly chosen visualization horizons. Install the [standalone Original Life script](dist/Tilo-Life.js), open the [offline Life Studio](dist/Life-Studio.html), or read the [Original Life guide](docs/original-life.md).

## Phase 1 scripts and settings

| Script | Displays |
| --- | --- |
| [Clock](dist/clock.js) | Local time, with a 12-hour or 24-hour display |
| [Battery](dist/battery.js) | Battery level and charging status when available |
| [Day Progress](dist/day-progress.js) | Elapsed share of the current local day |
| [Year Progress](dist/year-progress.js) | Elapsed share of the current local calendar year |

1. Install Scriptable from the App Store. Open the linked script above and copy its entire contents. On a local checkout, open the matching file in `dist/`.
2. In Scriptable, tap **+**, paste the script, and give it a distinct name, such as **Tilo Clock**. Run it in the app to preview the small layout.
3. Add a Scriptable widget to the Home Screen. Choose Small, Medium, or Large. Long-press it, tap **Edit Widget**, and select your saved script.
4. Optionally enter a parameter such as `dark,lavender,12h`. Leave it blank for system appearance, monochrome, and 24-hour time.

Parameters are comma-separated and positional. Leave an empty slot to keep its default, as in `,blue`.

| Position | Choices |
| --- | --- |
| Appearance | `auto`, `light`, `dark` |
| Accent | `mono`, `lavender`, `blue` |
| Clock format | `24h`, `12h` |

In dark mode, the accent colors the main dot-matrix value on all four widgets. In both appearances, it also colors the completed progress dots on Battery, Day Progress and Year Progress. To preview a different Home Screen size, set `previewSize` to `medium` or `large` in the script. Lock Screen widgets are outside this release.

Each displayed value is a snapshot from the last render. Scriptable's `refreshAfterDate` sets the earliest eligible refresh. iOS controls when the widget actually refreshes, so the displayed time or progress can lag. [Scriptable refresh behavior](https://docs.scriptable.app/listwidget/#refreshafterdate)

Day and year progress use elapsed time between local calendar boundaries, accounting for daylight-saving changes and leap years. Percentages are rounded down for calendar progress and to the nearest integer for battery.

## Develop

Use Node.js 22 or later. The build and tests use Node's standard library and need no package installation.

```sh
npm run build
npm run check:dist
npm test
```

- `src/widgets/` contains the ten Original categories and their layout registries, providers, and entry points.
- `src/rendering/`, `src/typography/`, `src/components/`, and `src/core/` contain shared drawing, glyphs, geometry, and date logic.
- `src/themes/original.js` defines Original’s colors, LED editions, and illumination presets.
- `src/platform/` draws the same commands on Scriptable and browser Canvas.
- `scripts/original-entries.cjs` lists the ten generated script and Studio pairs. Commit regenerated `dist/` files alongside source changes.
- `npm run check:studios` checks the ten offline Studios with Chrome. Set `CHROME_BIN` if Chrome is installed in a different location.

See the [release checklist](docs/release-checklist.md) for device verification and packaging.

## Phase 1 status

- Initial spend ₹0. Scripts run locally and require no paid service or API key.
- Automated checks cover provider logic, calendar boundaries, themes, fitting and execution against mocked Scriptable APIs.
- The Phase 1 iPhone checks passed: all four widgets rendered, Battery and Year Progress displayed their dark accents, and the Medium and Large layouts fit. Clock showed the correct time when rendered. Refresh timing remains controlled by iOS.
- Tilo Widgets name availability remains pending.
