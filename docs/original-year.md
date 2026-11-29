# Tilo Year · Original

Stage 3.3 brings twelve offline calendar-year layouts to Scriptable. Each shows the Gregorian year in the device's local calendar or a configured timezone. The standalone widget reuses the Original collection's native renderer and 5×7 matrix font.

## Install

1. Copy the entire [Tilo-Year.js](../dist/Tilo-Year.js) into a new Scriptable script, then name it **Tilo Year**.
2. Run it once to preview Medium Epoch. To preview another configuration in the app, edit the `defaultParameter` object at the top of the script.
3. Add a Small or Medium Scriptable Home Screen widget. Long-press it, select **Edit Widget**, and choose **Tilo Year**.
4. Leave **Parameter** blank for Epoch on Medium or Epoch Mini on Small. Enter a layout name such as `chronicle` or `orbit-year`, or paste configuration JSON.
5. Download the [offline Year Studio](../dist/Year-Studio.html) and open it in a browser. It previews any valid calendar date and copies JSON for the widget. Preview dates are excluded from the export.

## Layouts

![Browser previews of all twelve Year layouts](year-layouts.png)

| Size | Layout and ID | What it shows |
| --- | --- | --- |
| Medium | Epoch · `epoch` · TY-M01 | 37-column annual matrix, date ordinal, completion and days ahead. |
| Medium | Odyssey · `odyssey` · TY-M02 | Three interleaved rings, center day ordinal, large percentage and days ahead. |
| Medium | Almanac · `almanac` · TY-M03 | Twelve sequential month grids, highlighted current month, completed month count and date. |
| Medium | Meridian · `meridian` · TY-M04 | Matrix percentage, completed and future days, and twelve monthly progress segments. |
| Medium | Chronicle · `chronicle` · TY-M05 | Week-by-week heatmap, aligned to actual weekdays, with month and progress labels. |
| Medium | Hourglass · `hourglass` · TY-M06 | Proportional hourglass with today's neck marker and an exact count of future days. |
| Small | Epoch Mini · `epoch-mini` · TY-S01 | All calendar days arranged in 21 columns, with percentage and future days. |
| Small | Orbit Year · `orbit-year` · TY-S02 | Three rings with a selectable center metric and day ordinal. |
| Small | Percent · `percent` · TY-S03 | Matrix percentage with 25 segmented steps and an optional partial final segment. |
| Small | Countdown · `countdown` · TY-S04 | Calendar-year days remaining, with an explicit convention for including today. |
| Small | Chapters · `chapters` · TY-S05 | Twelve month tiles with a current-month outline, progress bar, and completed-month count. |
| Small | Sand · `sand` · TY-S06 | Compact digital hourglass, with optional pure artwork mode. |

## Configuration

Use a layout name or JSON. For example:

```json
{"layout":"chronicle","timezone":"Asia/Kolkata","weekStart":"sunday","direction":"remaining","todayMarker":"outline","edition":"ice-blue"}
```

Settings are merged in order from shared Original defaults, to Year defaults, to the selected layout, to explicit configuration. A wrong-family layout or invalid JSON uses the family's default. The studio exports flat keys. The matching PDF sections also accept supported nested keys, such as `calendar.timezone`, `appearance.glowIntensity`, `dayMatrix.todayMarker`, and `orbit.centerMetric`. Flat keys take precedence. Simulated dates and calendar counts cannot override the production calendar.

| Keys | Values |
| --- | --- |
| `edition`, `color`, `todayColor` | White, Lavender, Ice Blue, Phosphor, Amber or Crimson using `white`, `lavender`, `ice-blue`, `phosphor`, `amber`, `crimson`. Custom colors use `#RRGGBB`. White uses Lavender for today by default. Colored editions use white. |
| `preset` | `classic` (0% glow, 100% brightness), `soft-glow` (45%, 100%), `neon` (85%, 100%), `night` (15%, 45%) |
| `glow`, `brightness`, `roundness` | Fractions in ranges 0–1, 0.2–1 and 0–0.5 |
| `direction`, `todayMarker` | `elapsed` or `remaining`; `accent`, `outline`, `halo`, or `inset`. Thin halo markers use outline fallback. |
| `timezone`, `weekStart` | `device` or an IANA timezone; `monday` or `sunday` for Chronicle |
| `centerMetric`, `remainingMode` | `percentage`, `day-number`, or `remaining`; `exclude-today` or `include-today` |
| `percentagePrecision`, `heroPrecision` | 0, 1 or 2 decimal places. Supporting percentages default to 2, large percentages to 0. |
| General visibility | Booleans `showHeader`, `showFooter`, `showYear`, `showDayNumber`, `showPercentage`, `showCompletedDays`, `showRemainingDays`, `showDate` (Almanac), `showInactivePixels`, `showTodayMarker`, `reduceDenseGridGlow` |
| Month options | `showMonthLabels`, `showCompletedMonths`, `highlightCurrentMonth`, `showMonthStrip`, `showMonthProgress` |
| Chronicle options | `showWeekdayLabels`, `showWeekNumber`, `highlightCurrentWeek` |
| Percent options | `showProgressBar`, `allowPartialSegments` |
| Hourglass and Sand | `showInactiveParticles`, `showCurrentParticle` |
| `pureDisplay` | Hide metadata in Epoch, Epoch Mini, Almanac, Chronicle, Chapters and Sand. |

## Calendar and refresh

On 29 November 2026, the calendar is on day 333 of 365. It shows 332 completed days, 32 future days, 33 including today and 90.96% complete. Today stays separate even when the matrix illuminates future days. December 31 stays below 100% and January 1 resets automatically. Almanac places days sequentially, while Chronicle aligns real weekdays. Chronicle shows ISO week numbering in Monday mode and labels Sunday alignment explicitly.

The bundle needs no network, permissions, API key or cache. It requests the next midnight in the selected calendar timezone. An invalid timezone falls back to the device and is labelled on the widget. iOS decides when the widget reruns, so the displayed day can lag after midnight. The hourglass represents a proportion, with 54 active particles split between the upper and lower chambers. Its neck marker represents today.

## Specification review

| PDF pages | Implementation |
| --- | --- |
| 1–16 | Twelve approved compositions, with no outside-year dots and no animation. Browser previews use the PDF’s reference date. |
| 17–20 | Reuses Original colors, 5×7 numeral bitmaps and square pixel renderer. Today has four marker styles, six editions and four illumination presets. Annual grids and rings use reduced glow. |
| 21–23 | Offline studio with configurable previews, copied JSON and reset. Calendar-driven components render matrices, rings, monthly modules, weekly heatmaps, bars, and an hourglass. |
| 24–27 | Reference geometry adapts to the estimated widget frame. Physical pixel snapping preserves bounds. Ring cores are slightly narrower on the inner rings to preserve separation. Gregorian calculations use date-only arithmetic, with a separate timezone-aware refresh calculation. |
| 28–37 | Stable layout registry and settings precedence implemented. One standalone Scriptable bundle uses the shared native renderer, with an independent calendar engine and no external API. |
| 38–42 | Automated, distribution and offline browser checks are included. The project owner confirmed physical iPhone testing is complete. Release sign-off remains pending. Battery is the next design stage. |

## Release checklist

[Download all twelve browser previews](year-previews.zip).

- [x] Build the standalone script and offline customization studio.
- [x] Document installation, parameters, countdown conventions, and refresh behavior.
- [x] Capture all twelve illustrative layout previews.
- [x] Test common and leap-year dates, century rules, both week starts, 54-column heatmaps, fixed-zone DST, dot counts, particle conservation, and 288 fixed layout/edition/preset combinations.
- [x] Project owner confirmed physical iPhone testing is complete.
- [ ] Validate Retina rendering, text, spacing and glow on multiple physical iPhones with Small and Medium widgets.
- [ ] Test light, dark and tinted Home Screen modes, observe midnight refresh, and measure render time and memory on-device.
- [ ] Approve the release candidate. Name availability remains pending.
