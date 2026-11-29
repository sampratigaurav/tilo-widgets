# Tilo Calendar · Original

Stage 3.6 includes eighteen Small, Medium and Large calendar widgets. It uses Scriptable's native rendering and reads iOS Calendar only after you choose event sources. The studio and release previews use fictional events.

## Install

1. Copy the entire [Tilo-Calendar.js](../dist/Tilo-Calendar.js) file into a new Scriptable script named **Tilo Calendar**.
2. Run it in the app. Choose **Preview fictional events** to see a sample, or **Preview on device** for your date and configured sources. The script previews Date by default. To preview a different face or settings profile in the app, edit the `defaultParameter` object at the top, such as `{"layout":"agenda","profile":"work"}`.
3. For appointments, run the script while Scriptable is open and choose **Choose calendar sources**. Choose all permitted calendars or explicitly select calendars and grant read access in iOS when prompted. Use **Choose event privacy** to select the default detail level for that profile.
4. Add a Scriptable widget, select **Tilo Calendar**, and use a layout name or JSON in its **Parameter** field. A blank parameter selects Date on Small, Signature on Medium, or Command on Large when the script's default object is blank.
5. Open the [offline Calendar Studio](../dist/Calendar-Studio.html) in a browser to preview settings and copy JSON. **Inherit** uses the source configured on the phone. **None** explicitly prevents event retrieval. **Selected** uses the chosen profile's saved calendar IDs unless explicit IDs are supplied.

## Layouts

![Illustrative previews of all eighteen Calendar widgets](calendar-layouts.png)

| Size | Name, parameter, ID | Contents | Event access |
| --- | --- | --- | --- |
| Small | Date · `date` · TC-S01 | Matrix day, month and weekday | None |
| Small | Pocket · `pocket` · TC-S02 | Numeric month grid, optional event markers | Optional |
| Small | Mosaic Mini · `mosaic-mini` · TC-S03 | Monthly progress or event density matrix | Optional |
| Small | Next · `next` · TC-S04 | Upcoming or ongoing timed appointment, time and countdown | Required |
| Small | Week Mini · `week-mini` · TC-S05 | Current week date strip, optional event markers | Optional |
| Small | Load Mini · `load-mini` · TC-S06 | Daily count, occupied duration and 24 local-hour cells | Required |
| Medium | Signature · `signature` · TC-M01 | Matrix date, weekday and month grid | Optional |
| Medium | Agenda · `agenda` · TC-M02 | Appointments with start/end, all-day grouping and overflow | Required |
| Medium | Timeline · `timeline` · TC-M03 | Proportional horizontal timeline with two tracks and overflow | Required |
| Medium | Mosaic · `mosaic` · TC-M04 | Monthly pixel grid and progress or density summary | Optional |
| Medium | Weekline · `weekline` · TC-M05 | Seven modules, five event segments per day and deduplicated weekly count | Optional |
| Medium | Horizon · `horizon` · TC-M06 | Adaptive countdown and approach or ongoing progress | Required |
| Large | Command · `command` · TC-L01 | Day and month dashboard, with up to two upcoming events | Optional |
| Large | Planner · `planner` · TC-L02 | Vertical time axis, all-day section and parallel event columns | Required |
| Large | Chronicle · `chronicle` · TC-L03 | Large monthly tiles, optional density and event markers | Optional |
| Large | Rhythm · `rhythm` · TC-L04 | Weekly occupied/free heatmap at 30- or 60-minute resolution | Required |
| Large | Orbit · `orbit` · TC-L05 | A monthly orbit of 28–31 dates with optional event ring and pure artwork | Optional |
| Large | Observatory · `observatory` · TC-L06 | Four configurable metrics, weekly occupancy chart and next event | Required |

## Configuration

```json
{"layout":"rhythm","profile":"work","timezone":"Asia/Kolkata","intervalMinutes":30,"startHour":9,"endHour":18,"eventDetails":"busy"}
```

| Settings | Accepted options |
| --- | --- |
| `layout`, `profile` | Layout key. Profile is a local name containing up to 32 letters, numbers, underscores or hyphens. Default is `default`. A wrong-family layout falls back to that widget size's default. |
| `selectionMode`, `selectedCalendarIds` | `none`, `all` or `selected`. An empty or unmatched selection queries no events. Configure IDs on the iPhone through the picker. |
| `eventDetails` | `busy` (default), `full`, `hidden` or `date-only`. Hidden replaces titles with bullets and retains times. Date-only disables event retrieval. |
| `timezone`, `locale`, `timeFormat` | `device` or IANA timezone, `system` or locale such as `en-IN`, `12h` or `24h`. An invalid zone falls back to the device. |
| `weekStart`, `showWeekNumbers`, `showAdjacentMonthDates`, `weekendStyle` | `sunday` / `monday`; optional ISO weeks when aligned to Monday; optional adjacent dates; `standard` / `dim`. |
| `progressMode`, `densityMode` | `calendar-date` / `continuous`; `progress`, `event-count`, `occupied-duration`, `binary`. Today and future event markers stay distinct. |
| `completedEvents`, `includeAllDay`, `separateAllDayEvents`, `eventColorMode` | `hide` / `dim` / `show`; all-day display options; `tilo` / `native`. All-day items are identified on timelines and optionally grouped into a single Agenda row. |
| `upcomingHorizonDays`, `maximumAgendaRows`, `preferOngoingEvent`, `showOverflowIndicator` | 1–7 days, 1–4 rows, and booleans. |
| `startHour`, `endHour`, `intervalMinutes` | Working range of 00:00–24:00, defaults 08:00–20:00. Rhythm accepts 30 or 60 minutes. |
| `excludeFreeEventsFromOccupancy`, `excludeAllDayFromOccupancy`, `showCurrentTimeMarker`, `showContinuationIndicators` | Booleans. Free and all-day events are excluded from occupancy by default. |
| `adaptiveUnits`, `countdownPrecision`, `progressWindowMinutes` | Booleans for adaptive units, `minutes` or `seconds` in the small countdown, and a 15–1,440-minute approach window (default 180). Seconds are sampled when the widget renders. Horizon uses the chosen adaptive unit for the matrix readout. |
| `palette`, `preset`, `glow`, `brightness`, `roundness` | Six Original palettes and four presets. Fractions in ranges 0–1, 0.2–1 and 0–0.5. |
| `showLeadingZeros`, `showInactivePixels`, `highlightToday`, `showEventIndicators`, `showDateLabels`, `showEventRing`, `showNextEvent`, `showHeader`, `showFooter`, `showYear`, `showWeekday` | Layout-specific booleans. |
| `pureDisplay` | Removes metadata and adjusts the composition on Mosaic Mini, Mosaic and Orbit. |
| `modules` | Observatory accepts up to four of `today-event-count`, `today-occupied-duration`, `weekly-event-count`, `working-window-occupancy`, `working-window-free`, `weekly-occupied-duration`, `month-event-days`, `next-countdown`. |

The compact settings above can also be provided in the supported PDF-style sections, including `appearance`, `matrix`, `calendar`, `events`, `schedule`, `density`, `countdown`, `orbit`, `privacy` and `content`. Top-level keys win over overlapping nested keys. Simulation values in the studio do not enter the live configuration. The standalone also supports `"demo":true` for an explicitly fictional Home Screen sample.

## Permissions, privacy and refresh

- Calendar sources default to **None**. Optional layouts still show date information. Required layouts distinguish disabled, empty selection, denied permission, unavailable data and a genuinely empty schedule. [Scriptable Calendar API](https://scriptable.app/docs/reference/calendar/)
- Each settings profile stores calendar IDs and preferences locally. The widget queries native events within the necessary window. In Busy and Hidden modes it leaves titles unread, and it leaves locations, notes and attendees unread in all modes. No event records are written to disk or transmitted. iOS manages the displayed widget snapshot. [Scriptable CalendarEvent API](https://scriptable.app/docs/reference/calendarevent/)
- Overlapping intervals are merged for occupancy. Month and week markers use local calendar dates. Repeated DST hours combine their actual elapsed spans, skipped hours have no duration, and the 24-hour layout keeps 24 wall-clock positions. Overlap indicates intersecting intervals.
- Date-only requests normally target midnight. Event-aware layouts request one, five or fifteen minutes, depending on the view, with earlier eligible times at relevant event boundaries or midnight. iOS controls actual refresh. Countdown values and current-time marks are sampled. The widget attempts to open Apple Calendar from live date or authorized views. The tap destination needs iPhone validation. [Scriptable refresh behavior](https://scriptable.app/docs/reference/listwidget/#refreshafterdate)

## Specification review

| PDF pages | Implementation |
| --- | --- |
| 1–22 | All eighteen approved compositions and family defaults. Previews use the reference date and fictional data, so some weekly totals and event markers differ from the PDF. |
| 23–27 | Shared 5×7 font, exact nine icon bitmaps, six editions, four illumination presets and semantic display colors. Native event titles use system type. |
| 28–31 | Offline studio, date and permission simulation, independent profiles, pure artwork, and a private-data-free JSON export. |
| 32–38 | Native calendar querying and filtering, occurrence deduplication, occupancy merging, DST-aware schedule math, and refresh calculation. |
| 39–50 | Stable layout IDs, compact configuration with supported nested fields, shared drawing primitives and one standalone Scriptable bundle. Large canvas sizing is estimated from the device screen and adapted from the reference dimensions. |
| 51–59 | Automated and offline browser verification, installation instructions, and individual screenshots. The project owner confirmed that Calendar works on their iPhone. Stage 3.7 Day is next on the design roadmap. |

## Release checklist

[Download all eighteen browser previews](calendar-previews.zip).

- [x] Standalone bundle, offline studio, configuration and permission docs.
- [x] All 18 approved layouts and 432 fixed appearance combinations checked locally.
- [x] Common and leap-year dates, six-row grids, ISO rollover, both DST transitions, event clipping, recurring instances and privacy behavior checked locally.
- [x] All eighteen illustrative screenshots captured.
- [x] Project owner confirmed that Calendar works on their iPhone.
- [ ] Validate permission prompts and revocation, source selection, and recurring events in live Scriptable on iPhone.
- [ ] Validate Small, Medium and Large rendering, separate instances, midnight and countdown refresh, tint, glow, memory and Calendar tap behavior on-device.
- [ ] Approve the release candidate. Tilo name availability remains pending.
