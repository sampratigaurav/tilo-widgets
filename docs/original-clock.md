# Tilo Clock · Original

## Install

1. Copy the complete [Tilo-Clock.js](../dist/Tilo-Clock.js) file into a new Scriptable script named **Tilo Clock**.
2. Run it once in Scriptable for the default Medium Signature preview.
3. Add a Small or Medium Scriptable Home Screen widget. Long-press it, choose **Edit Widget**, and select **Tilo Clock**.
4. Leave **Parameter** blank for Small Stack or Medium Signature. Enter a layout name such as `compact` or `dual`, or paste JSON from the [Clock Studio](../dist/Clock-Studio.html). Download the HTML and open it locally in a browser. The JSON configures the installed script.
5. For Large, use the [Phase 1 Clock](../dist/clock.js).

## Layouts

![Browser previews of the eight Original clock layouts](clock-layouts.png)

| Family | Layout / registry ID | Default behavior |
| --- | --- | --- |
| Medium | `signature` / TC-M01 | Horizontal 12h time with a matrix period. Date and timezone are optional. |
| Medium | `orbit` / TC-M02 | 12h time, date, 60-dot ring and minute readout. The timezone label is optional. |
| Medium | `timeline` / TC-M03 | 12h time and date with a 60-segment ruler, longer marks at five-minute intervals, and fixed scale labels. |
| Medium | `dual` / TC-M04 | Device time and UTC in 24h format, with cities, offsets, independent dates and offset difference. |
| Small | `stack` / TC-S01 | Oversized stacked 12h digits, with no colon. |
| Small | `compact` / TC-S02 | Horizontal 12h digits, matrix period and date. |
| Small | `orbit-mini` / TC-S03 | 12h time and minute readout inside a 60-dot ring. |
| Small | `modular` / TC-S04 | Stacked hours and minutes in labeled modules, with 77% relative brightness for minutes and 15% default glow. |

All layouts use white by default. Soft Glow is the common preset. Modular has a softer default. Split and Stealth are in the backlog.

## Parameters

Provide a layout name or a JSON object. Invalid JSON uses the widget family's defaults. A layout selected for the wrong size falls back to Stack or Signature. Numeric overrides are fractions. Studio sliders display them as percentages.

| Keys | Accepted values |
| --- | --- |
| `layout` | One of the layout names above |
| `edition` | `white`, `lavender`, `ice-blue`, `phosphor`, `amber`, `crimson` |
| `color` | Optional custom `#RRGGBB` that overrides the edition |
| `preset` | `classic` (0% glow, 100% brightness), `soft-glow` (45%, 100%), `neon` (85%, 100%), `night` (15%, 45%) |
| `glow`, `brightness`, `roundness` | 0–1, 0.2–1, 0–0.5 respectively |
| `secondaryBrightness` | 0.4–1; defaults to 0.77 for Dual and Modular |
| `format` | `12h` or `24h` |
| `timezone`, `secondaryTimezone` | `device` or an IANA timezone, for example `Asia/Kolkata` or `Europe/London` |
| `primaryCity`, `secondaryCity` | Optional custom Dual city labels |
| `leadingZero`, `showAMPM`, `showDate`, `showTimezone`, `showInactivePixels` | Booleans; AM/PM is applicable in 12h mode |
| `orbitMode` | `progress` fills elapsed minutes, `position` lights the current minute, and `trail` lights the current minute and eleven preceding positions |
| `showRing`, `showCenterValue` | Booleans for Orbit and Orbit Mini |
| `showCityNames`, `showOffsets`, `showTimeDifference` | Booleans for Dual. `showTimezone` controls its timezone row and `showDate` controls both local date labels. |
| `showModuleLabels` | Boolean for Modular |

```json
{"layout":"dual","edition":"ice-blue","timezone":"Asia/Kolkata","secondaryTimezone":"Europe/London","primaryCity":"Bengaluru","preset":"soft-glow"}
```

Timezones use the device's timezone database and are evaluated for each rendered instant. Invalid timezone IDs fall back to the device timezone and display a fallback marker. The clock runs offline. It requests the next minute boundary as its earliest eligible refresh. iOS determines when it actually refreshes.

## Specification and implementation

| PDF pages | What shipped in this candidate |
| --- | --- |
| 2–10 | Eight clock faces built from a shared drawing model. Gallery and studio previews show illustrative times. |
| 11–13 | Exact 5×7 glyph bitmaps, scalable square LEDs, original theme tokens, six LED colors and four illumination presets. Glow uses three translucent layers behind each lit core. |
| 14–15 | Offline studio with all controls, reset, copied JSON and custom hex. Scriptable exposes screen dimensions; the native adapter estimates widget dimensions from known screen sizes and uses a conservative fallback. The drawing model fits to the supplied bounds and snaps geometric edges at the display scale. |
| 16–21 | Timezone-aware clock model, separate Dual dates, aligned refresh request, layout defaults and validated configuration. The proposed nested schema is represented by a flat widget parameter to make manual configuration easier. |
| 22–23 | Shared modules for configuration, time formatting, glyphs and the drawing model, plus Scriptable and browser adapters. One standalone script covers the collection. |
| 24–26 | Automated checks for all eight layouts, 192 edition/preset combinations, all minutes and hours, metadata, timezones, DST, fallback and mocked native drawing. Installation and configuration docs are included. |
| 27 | Weather is the next design stage. The other widgets are outside this change. |

The diagrams use nominal reference coordinates. Where dimensions compete with metadata or available width, the renderer scales or repositions content to preserve the proportions and keep it in bounds. The Orbit registry default hides the timezone label; it can be enabled explicitly. Progress, Position and Trail resolve the specification's different ring treatments as separate modes.

## Release candidate checklist

- [x] Generate the standalone installation script and offline studio.
- [x] Document setup, parameters and refresh behavior.
- [x] Run automated verification and inspect preview screenshots.
- [x] Original Clock worked on the project owner’s iPhone.
- [ ] Validate both sizes on multiple physical iPhones. Check Retina sharpness, metadata legibility, and light, dark and tinted Home Screens.
- [ ] Observe refresh across minute boundaries and test Airplane Mode, daylight-saving behavior and timezone changes on-device.
- [ ] Measure launch time and memory on a physical iPhone, particularly with Neon enabled.
- [ ] Approve the release candidate after on-device validation. Tilo name availability remains pending.
