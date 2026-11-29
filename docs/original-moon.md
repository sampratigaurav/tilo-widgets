# Tilo Moon · Original

Moon Stage 3.8 shows the current geocentric phase and illumination, lunar age, lunation progress and principal-event countdowns. The Medium default is **Luna**. The Small default is **Luna Mini**.

## Install on iPhone

1. Copy [Tilo-Moon.js](../dist/Tilo-Moon.js) into a new Scriptable script named **Tilo Moon**.
2. Run it once in Scriptable to preview it. Set `defaultParameter` near the top to a layout key or configuration object to preview a specific composition in the app.
3. Add a Small or Medium Scriptable widget to the Home Screen and choose **Tilo Moon**. Leave **Parameter** empty for the default or enter a key such as `observatory`.
4. Download and open [Moon Studio](../dist/Moon-Studio.html) in a browser. Use **Copy configuration** and paste the JSON into the widget’s **Parameter** field. Each widget instance can use its own settings.

Use `{"layout":"luna","demo":true}` on-device for the specification’s fixed sample. Studio always simulates lunar age and omits it from exports.

## Layouts

| ID | Size | Layout key | Display | Base refresh request |
| --- | --- | --- | --- | --- |
| TM-M01 | Medium | `luna` | Phase disk, illumination and age | 30 min |
| TM-M02 | Medium | `orbital` | 60-position cycle dial, age and cycle progress | 30 min |
| TM-M03 | Medium | `phases` | Eight phase symbols in a row or 4 × 2 grid | 30 min |
| TM-M04 | Medium | `terminator` | 33 × 33 annotated disk | 60 min |
| TM-M05 | Medium | `selene` | Countdown and 24-cell event-to-event bar | 15 min |
| TM-M06 | Medium | `eclipse` | Disk and 72-position Ice Blue cycle halo | 30 min |
| TM-M07 | Medium | `lunation` | Illumination curve and phase event labels | 30 min |
| TM-M08 | Medium | `observatory` | Disk and four independently configurable tiles | 15 min |
| TM-S01 | Small | `luna-mini` | Compact disk, phase and illumination | 30 min |
| TM-S02 | Small | `crescent` | 31 × 31 lunar silhouette | 60 min |
| TM-S03 | Small | `orbit-mini` | Compact 60-position cycle dial | 30 min |
| TM-S04 | Small | `phase-mini` | Eight phases in a four-by-two grid | 30 min |
| TM-S05 | Small | `full-moon` | Event countdown with corresponding icon | 15 min |
| TM-S06 | Small | `lunar-age` | Age and 30 fractions of the current lunation | 30 min |
| TM-S07 | Small | `halo` | Disk and decorative 72-position halo | 60 min |
| TM-S08 | Small | `monolith` | 100-cell illumination matrix | 30 min |

[Launch board](moon-layouts.png) · [Individual layout previews](moon-previews.zip). The board uses the specification’s simulated 10.2-day sample, about 78% illuminated and 34.5% through its idealized cycle.

## Customize

- **Appearance** — Six LED editions, four presets, brightness, glow, corner radius and optional matrix numerals. Ten layouts support pure artwork. Crescent and Halo enable it by default. Estimates retain a source label in pure artwork mode.
- **Disk** — Choose 11, 15, 21, 31 or 33 cells across. The experimental 41 × 41 disk requires opt-in. Northern and Southern styles rotate the artwork by 0° or 180°. Custom orientation offers an angle control. Shadow can use matrix gray, earthshine-inspired gray or hidden. A faint new-Moon outline is optional.
- **Rings and matrices** — Cycle rings start at the top and track elapsed lunation. Decorative halos have independent color and opacity. Monolith offers horizontal, vertical, serpentine, reverse, center-out and spiral traversal.
- **Events and Observatory** — Choose new Moon, first quarter, full Moon or last quarter. Observatory’s twelve tile types include four events, distance, longitude and lunation duration. Timezone and 12/24-hour format affect displayed event times. Absolute event instants stay the same.
- **Privacy** — Astronomy runs locally with no account, network requests, location permissions, analytics, calendar or Health access. Studio excludes preview age and has no observer coordinate inputs.

```json
{"layout":"halo","appearance":{"preset":"night","glowIntensity":0.25},"halo":{"color":"#C7B5FF","opacity":0.65},"lunarDisk":{"orientation":"custom","rotation":45}}
```

## Specification analysis

| PDF pages | Design and implementation |
| --- | --- |
| 1–20 | Eight layouts per size with stable IDs and launch boards. Shared rendering preserves circular geometry on the 338 × 158 and 158 × 158 canvases. |
| 21–25 | Original monochrome tokens, semantic event colors and element-specific glow. Studio includes all twelve 9 × 9 bitmaps. The phase and countdown faces use the 11 × 11 masked illustrations specified on their layout pages. |
| 26–30 | Offline simulation, layout-aware controls, compatible pure artwork, six traversal orders and reusable disk, ring, phase sequence, curve, matrix and counter geometry. |
| 31–35 | Local ephemeris and labeled mean-cycle fallback. Consecutive new-Moon events define age and cycle progress in ephemeris mode. Nearest-45° phase categories and event crossings are independent. The curve samples 121 instants per lunation and displays 41. |
| 36–38 | Shared Retina drawing, cached disk and ring coordinates, reduced dense-grid glow and adaptive refresh requests. |
| 39–54 | Validated layout defaults, explicit overrides, one standalone Scriptable bundle and independent configurations. The source follows the existing repository structure and handles malformed settings, unsupported sizes and unavailable astronomy. |
| 55–62 | Automated release checks, launch imagery, experimental features and deferred scope. Physical iPhone verification, runtime measurements and release sign-off remain pending. |

## Provider, accuracy and refresh

The standalone script bundles **Astronomy Engine 2.1.19** with its MIT notice. It uses MoonPhase, Illumination and SearchMoonPhase. The mean-cycle fallback uses a 29.530588-day period anchored to the U.S. Naval Observatory’s April 8, 2024, 18:21 UTC new Moon. It carries an estimate label and provides no distance. Select mean-cycle handling or disable automatic fallback in Studio. [Astronomy Engine JavaScript](https://github.com/cosinekitty/astronomy/tree/master/source/js) · [USNO event reference](https://aa.usno.navy.mil/calculated/moon/phases?date=2024-4-08&format=p&nump=5&submit=Get+Data).

The regression suite compares four sampled principal events against USNO times at a five-minute tolerance and two illumination samples at a 0.5 percentage-point tolerance. [USNO illumination table](https://aa.usno.navy.mil/calculated/moon/fraction?submit=Get+Data&task=00&tz=0.00&tz_label=false&tz_sign=-1&year=2024).

Countdown faces request more frequent updates in the final 24 hours and final hour. Earlier category and event boundaries also drive requested refresh. The widget uses a one-minute **NOW** window, then rolls to the next occurrence. iOS controls when the widget actually runs.

Local sky orientation, atmospheric halos, photographs, craters, libration, moonrise and moonset, eclipse and supermoon detection, Large and Lock Screen widgets, Apple Watch and continuous animation remain outside Moon v1.0.

## Verify before release

- On an iPhone, paste and run the standalone bundle. Test both widget sizes, airplane mode, tinted and dark Home Screen appearance and the experimental dense disk.
- Verify all four event targets, independent Observatory tiles, refresh behavior, stale-widget recovery and timezone display.
- Measure runtime and assess glow, fit and readability. Release sign-off and name availability remain pending.

Spend remains ₹0. Run `npm run build`, `npm run check:dist` and `npm test` locally.
