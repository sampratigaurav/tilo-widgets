# Tilo Day · Original

Day Stage 3.7 shows your position in a local day or a configured time window. It calculates progress on-device using the clock. It makes no network requests, requests no permissions and stores no activity history.

## Install on iPhone

1. Copy [Tilo-Day.js](../dist/Tilo-Day.js) into a new Scriptable script named **Tilo Day**.
2. Add a Small or Medium Scriptable widget to the Home Screen and choose **Tilo Day**.
3. Leave **Parameter** empty for the size’s default layout, use a layout key such as `grid-144`, or paste JSON from [Day Studio](../dist/Day-Studio.html).
4. Download and open Day Studio in a browser. Set a preview date and time, select a layout, then choose **Copy configuration**. Each Home Screen instance can use its own parameter. A JSON parameter with `"demo":true` shows the fixed 18:00 sample and displays a DEMO label. The legacy `day-progress.js` script remains available.

## Layouts

| ID | Size | Layout key | Display |
| --- | --- | --- | --- |
| TD-M01 | Medium | `continuum` | Matrix percentage and 96-cell timeline |
| TD-M02 | Medium | `meridian` | 48-position orbit with elapsed and remaining readouts |
| TD-M03 | Medium | `hourglass` | Conserved digital sand and remaining duration |
| TD-M04 | Medium | `horizon` | A 24-interval arc with a continuous position marker |
| TD-M05 | Medium | `duality` | Paired elapsed and remaining matrix counters |
| TD-M06 | Medium | `awake` | Waking-window progress, time until bed and schedule strip |
| TD-M07 | Medium | `grid-144` | 144-cell matrix by default |
| TD-M08 | Medium | `pulse` | Four phase panels, each with its own elapsed progress |
| TD-S01 | Small | `percent` | Percentage, 24-segment bar and remaining duration |
| TD-S02 | Small | `orbit-mini` | Compact 48-position dial |
| TD-S03 | Small | `mosaic-mini` | 96-cell compact matrix by default |
| TD-S04 | Small | `remaining` | Remaining duration with adaptive units |
| TD-S05 | Small | `sand` | Compact digital hourglass |
| TD-S06 | Small | `awake-mini` | Waking progress across 16 cells |
| TD-S07 | Small | `stack` | 24-segment vertical timeline |
| TD-S08 | Small | `quadrant` | Four compact phase panels |

Continuum and Percent are the Medium and Small defaults. [Preview board](day-layouts.png) · [Individual layout images](day-previews.zip).

## Customize a widget

- **Appearance** — Six LED editions, four illumination presets, adjustable glow, brightness, and corner roundness. Individual readouts can be hidden. Pure artwork is available for layouts with a visual that can stand on its own.
- **Time** — `full-day` runs from local midnight to the next local midnight. `waking-hours` defaults to 07:00–23:00, `working-hours` to 09:00–18:00 and `custom` to 09:00–21:00. Enter schedule times in 24-hour format. A start later than the end makes an overnight window. Set `overnightGapState` to `waiting` to show the next window during the gap.
- **Timezone** — Uses the device timezone by default. An IANA timezone such as `Asia/Kolkata` can override it. An invalid identifier falls back to device time. Elapsed time uses real timestamps, so DST can make a full day 23 or 25 hours.
- **Matrices** — Continuum, Grid 144 and Mosaic Mini offer 24, 48, 96 or 144 cells. Medium also supports 288 and the experimental 1,440-cell setting, which requires explicit opt-in. The four basic traversals are horizontal, vertical, serpentine and reverse. Configurable matrices also offer center-out and spiral.
- **Phases** — Pulse and Quadrant default to 00:00, 06:00, 12:00 and 18:00 boundaries for a full day. Other windows default to four equal elapsed-time phases. If you define your own, provide exactly four contiguous phases covering the whole window.
- **Privacy** — Studio opens offline. Simulation inputs are omitted from the widget parameter. Schedule times and custom phase definitions are omitted unless you select **Include personal schedule in exported JSON**. The selected time-window mode is still exported.

```json
{"layout":"awake-mini","mode":"waking-hours","wakeTime":"07:00","bedTime":"23:00","percentagePrecision":1}
```

## Specification analysis and implementation

| PDF pages | Design decision | Implementation |
| --- | --- | --- |
| 1–20 | Sixteen approved faces and the launch reference at 18:00 | Two widget families with a shared native renderer and a matching offline gallery |
| 21–24 | Black canvas, LED editions, preset glow and nine 9×9 icons | Shared Original tokens, matrix glyphs, and bitmap icons reproduced in the studio |
| 25–29 | Scope of controls, fractional pixels, interval resolution and fill order | Layout-aware controls and validation. Remaining fill changes direction while the outlined interval tracks elapsed position |
| 30–35 | Real calendar boundaries, overnight behavior, sand, phases and refresh | Duration conservation, elapsed-minute floor, remaining-minute ceiling, and no premature completion. The sand faces conserve 35 units |
| 36–48 | Visual defaults, configuration and technical handoff | Separate configuration, time model, render commands, native adapter and offline studio bundled with the existing build |
| 49–52 | Release checks, promotional priorities and version limits | Automated regression checks, full preview board and individual renders. Physical iPhone verification confirmed by the project owner. Release sign-off remains pending |

The launch fixture shows 75% at 18:00 on a regular 24-hour day and 68.8% for the default waking window. Duration and interval boundaries drive requested refreshes. Normal views request the next relevant minute or earlier transition, and eligible pure artwork can request its next discrete cell. iOS decides when the widget actually refreshes.

Phase 1 keeps spend at ₹0. Large widgets, second-by-second refresh, continuous animation, history, Health and solar data are outside Day v1.0. The project owner confirmed physical iPhone verification. Product name availability remains pending.

Run `npm test` and `npm run check:dist` after making changes. Regenerate the two standalone files with `npm run build`.
