# Tilo Countdown · Original

Stage 3.9 brings 24 Small, Medium and Large layouts for countdowns, count-ups, journeys, recurring events and deadlines. Days, Epoch and Observatory are the defaults for Small, Medium and Large.

## Install and create your first event

1. Copy [Tilo-Countdown.js](../dist/Tilo-Countdown.js) into a new Scriptable script named **Tilo Countdown**.
2. Run the script in Scriptable. Choose **Create or edit event**, then **Create event**. Enter a title and target. Use a date such as `2027-01-11` for an all-day event or a local timestamp such as `2027-01-11T09:00` for an exact countdown. You can also supply an ISO timestamp with a UTC offset.
3. Add a start for journey artwork, then save. Choose **Preview live widget** to check your event or **Preview sample** to see fictional events.
4. Add a Small, Medium or Large Scriptable widget to the Home Screen and select **Tilo Countdown**. Enter a layout key such as `mosaic`, or paste JSON copied from [offline Countdown Studio](../dist/Countdown-Studio.html). Use a matching widget size.

The first event becomes the default. Choose **Copy event and group IDs** or open an event and choose **Copy event ID** to find IDs for the parameter. Choose **Use as default** to change the default event. Use **Manage group** to organize dashboards, **Edit milestones** to set Momentum’s manual states, and **Save widget instance** to share a saved widget configuration by ID.

```json
{"layout":"epoch","eventId":"launch-day","appearance":{"palette":"lavender","preset":"soft-glow"}}
```

```json
{"layout":"command-center","groupId":"personal","appearance":{"preset":"classic"}}
```

Use `{"instanceId":"home-epoch"}` for a saved instance, or `{"layout":"atlas","demo":true}` to preview a fictional journey.

## Layouts

| ID | Size | Parameter | Display |
| --- | --- | --- | --- |
| TC-S01 | Small | `days` | Matrix countdown and adaptive detail |
| TC-S02 | Small | `orbit-mini` | 48-position journey ring |
| TC-S03 | Small | `mosaic` | 10 × 10 journey matrix |
| TC-S04 | Small | `sand` | Compact digital hourglass |
| TC-S05 | Small | `moment` | Event icon and countdown |
| TC-S06 | Small | `since-mini` | Compact count-up |
| TC-S07 | Small | `stack` | 24-segment vertical stack |
| TC-S08 | Small | `deadline` | Countdown with text and color urgency |
| TC-M01 | Medium | `epoch` | Matrix day count, hours and minutes, optional 48-segment bar |
| TC-M02 | Medium | `journey` | 20 × 5 journey matrix |
| TC-M03 | Medium | `orbit` | 60-position journey ring and percentage |
| TC-M04 | Medium | `hourglass` | Digital sand and duration |
| TC-M05 | Medium | `chronos` | Day, hour and minute columns |
| TC-M06 | Medium | `horizon` | 24-interval chronological arc |
| TC-M07 | Medium | `milestone` | Event icon, countdown and title |
| TC-M08 | Medium | `timeline` | Three upcoming events in target order |
| TC-M09 | Medium | `since` | Historical count-up |
| TC-M10 | Medium | `duality` | Two event panels |
| TC-L01 | Large | `observatory` | Primary event and up to three other events |
| TC-L02 | Large | `atlas` | Concentric journey rings |
| TC-L03 | Large | `calendar` | Adaptive civil-date grid with boundary markers |
| TC-L04 | Large | `command-center` | Up to four event modules |
| TC-L05 | Large | `chronicle` | Historical and upcoming events around one Today marker |
| TC-L06 | Large | `momentum` | Goal progress with up to three manual milestones |

[Launch board](countdown-layouts.png) · [Individual layout previews](countdown-previews.zip).

## Timing and customization

- **Exact and all-day events** — Exact countdowns use elapsed time. Date-only countdowns subtract civil dates in the event timezone. A 23-hour or 25-hour day still spans one calendar day. Exact events default to a 60-second **NOW** window, and date-only events use the entire target civil date.
- **Recurrence** — Weekly, monthly and annual rules keep local wall time. The original date anchors monthly and annual rules. Fixed intervals use exact 24-hour units. Edit **Advanced timing** for short-month, leap-day, skipped-DST-hour and repeated-DST-hour policies, or choose the previous occurrence as a journey start.
- **Lifecycle** — **SOON** appears before an event’s start. Completion can display **DONE**, switch to count-up, continue a configured recurrence or archive the event. A temporal milestone does not update a manual Momentum milestone.
- **Appearance** — Six LED editions, four illumination presets, adjustable glow, brightness and roundness, 16 bitmap icons, six matrix traversals and pure artwork on nine compatible layouts. For event-level choices, use **Event appearance** in Scriptable. Widget parameters can override the event palette.
- **Urgency** — Deadline defaults to 72-hour approaching and 24-hour critical thresholds. Other layouts can opt in. The event editor lets you override thresholds. Status uses text alongside color.
- **Privacy** — The widget uses local storage and the device clock. It uses no network, analytics, location, Apple Calendar or account. Standard Studio JSON excludes names and dates. A separate opt-in export includes the sample event’s title and dates. In Scriptable, private library export requires an explicit confirmation before copying to the clipboard.

## Specification analysis

| PDF pages | Design and implementation |
| --- | --- |
| 1–29 | All 24 stable layout IDs and three reference sizes. The launch board uses the fictional 100-day journey at 57.65% elapsed, with 42D 08H 24M remaining. |
| 30–38 | Original tokens and geometry, lifecycle and urgency labels, four illumination presets and the exact 16 supplied 9 × 9 icon bitmaps. |
| 39–42 | Offline Studio with simulated title and time, whitelist-based parameter export, and controls that follow layout compatibility. Shared components cover the matrix, orbit, sand, arc, calendar and event views. |
| 43–48 | Local event, group and instance references. Normalization separates civil days, exact durations and journey fractions. Tests cover rounding, date validity, DST, original-anchor recurrence, stable ordering and 35-unit sand conservation. |
| 49–50 | Native Retina drawing, boundary-aware refresh requests and recoverable local persistence. Events, groups, instances and preferences are committed together in versioned snapshots under `Tilo/countdown/backups/` so each saved library stays consistent. Rendering reads the newest valid saved snapshot and leaves the previous versions available for recovery. |
| 51–67 | Parsed registry, layout compatibility, theme and parameter validation, native event editor and standalone distribution. |
| 68–80 | Automated acceptance checks, full launch board, individual screenshots and version boundaries. The project owner confirmed physical iPhone verification. |

Countdown requests adaptive refresh intervals and earlier significant boundaries. It recalculates from the current timestamp each time it runs. iOS determines actual refresh timing. [Scriptable refresh documentation](https://docs.scriptable.app/listwidget/#refreshafterdate).

Live second-by-second updates, notifications, Apple Calendar import, iCloud sync, event sharing, custom bitmap editing, complex recurrence, Lock Screen and Apple Watch are outside v1.0.

## Verification

Run `npm run build`, `npm run check:dist` and `npm test`. The project owner confirmed physical iPhone verification. Spend remains ₹0. Product name availability and release sign-off remain pending.
