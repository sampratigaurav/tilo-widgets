# Tilo Battery · Original

Stage 3.4 adds twelve offline battery widgets to the Original collection. It uses the device’s battery level and power-state flags through Scriptable, and shares the Original LED renderer and 5×7 numerals.

## Install

1. Copy the full [Tilo-Battery.js](../dist/Tilo-Battery.js) file into a new Scriptable script named **Tilo Battery**.
2. Run it once to preview Medium Power. To preview another setup in the app, edit the `defaultParameter` object near the top of the script.
3. Add a Small or Medium Scriptable widget on the Home Screen, long-press it, choose **Edit Widget**, and select **Tilo Battery**. A blank Parameter selects Power on Medium or Power Mini on Small.
4. Enter a layout name or paste JSON. The [offline Battery Studio](../dist/Battery-Studio.html) previews each layout and copies its settings. Preview charge and power state are excluded from the export.

## Layouts

![Illustrative browser previews of the twelve Battery layouts](battery-layouts.png)

| Size | Name, parameter and ID | What it displays |
| --- | --- | --- |
| Medium | Power · `power` · TB-M01 | Large LED percentage, horizontal ten-segment battery, device and condition. Optional depleted percent and target. |
| Medium | Reactor · `reactor` · TB-M02 | Concentric 60- and 40-dot rings for the same battery, center lightning artwork, percentage and status. |
| Medium | Cell · `cell` · TB-M03 | 20×5 exact one-cell-per-percent matrix, four fill patterns, active/inactive counts and optional Pure Energy mode. |
| Medium | Voltage · `voltage` · TB-M04 | A 40-segment charge meter with calibrated percentage scale, configurable threshold zones and optional target. |
| Medium | Dynamo · `dynamo` · TB-M05 | Adaptive state artwork, percentage, 25-segment strip, points to full and optional target. |
| Medium | Reserve · `reserve` · TB-M06 | Semicircular 51-dot charge scale, needle, and numeric charge and condition. |
| Small | Power Mini · `power-mini` · TB-S01 | Large LED percentage, 20-segment strip and condition. |
| Small | Core · `core` · TB-S02 | Concentric rings with percentage, lightning or empty center; optional Pure Energy mode. |
| Small | Cell Mini · `cell-mini` · TB-S03 | 10×10 exact charge matrix, four fill patterns and optional Pure Energy mode. |
| Small | Cartridge · `cartridge` · TB-S04 | Upright ten-cell pack that fills from the bottom; optional Pure Energy mode. |
| Small | Bolt · `bolt` · TB-S05 | Adaptive 9×9 state artwork and numeric charge; optional Pure Energy mode. |
| Small | Stack · `stack` · TB-S06 | Ten progressively wider layers. Each represents ten percentage points. Optional Pure Energy mode. |

Endurance and Dial remain in the backlog.

## Configuration reference

Use a layout key or JSON. Invalid JSON and wrong-size layouts fall back to the selected widget family's default. Theme settings apply before layout defaults and explicit overrides. The PDF-style nested sections are supported for user settings, including `appearance`, `matrix`, `content`, `cellMatrix`, `batteryShape`, `rings`, `icons` and `instrument`; flat keys take precedence.

```json
{
  "layout": "voltage",
  "colorMode": "instrument",
  "thresholds": { "critical": 10, "low": 20 },
  "chargeTarget": { "enabled": true, "percentage": 80 }
}
```

| Settings | Values |
| --- | --- |
| `colorMode` | `adaptive`, `monochrome`, `custom`, or `instrument`. Voltage defaults to Instrument. Other layouts default to Adaptive Energy. |
| `edition`, `color` | `white`, `lavender`, `ice-blue`, `phosphor`, `amber`, `crimson`; optional `#RRGGBB` used in Custom mode. |
| `preset` | `classic` (0% glow, 100% brightness), `soft-glow` (45%, 100%), `neon` (85%, 100%), or `night` (15%, 45%). |
| `glow`, `brightness`, `roundness` | Fractions in ranges 0–1, 0.2–1 and 0–0.5. |
| `thresholds` | `critical` defaults to 10, `low` to 20. Low can be 2–50. Critical is at least 1 and below low. |
| `chargeTarget` | `enabled` defaults to false. `percentage` defaults to 80, valid 50–100 in increments of five. Power, Voltage and Dynamo only. |
| `fillDirection` | `horizontal`, `vertical`, `reverse` or `serpentine` on Cell and Cell Mini. |
| `centerMetric` | `percentage`, `lightning`, or `none` on Core. Reactor uses its fixed lightning. |
| `adaptiveStateIcons`, `icon` | Choose adaptive or fixed artwork on Dynamo and Bolt. Fixed options are `battery`, `lightning`, `full`, `low-battery`, `plug`, `power`, `unavailable`, and `warning`. The ninth bitmap, `power-saving`, is reserved. |
| General display | `showHeader`, `showFooter`, `showPercentage`, `showStatus`, `showLastUpdated`, `showInactivePixels`, `reduceDenseGridGlow`, `partialSegments`. |
| Layout details | `showDepletedPercentage`, `showPointsToFull`, `showNeedle`, `showScale`, `showCondition`, `showActiveCount`, `showInactiveCount`. |
| `pureDisplay` | Removes ordinary labels and recomposes Cell, Cell Mini, Core, Cartridge, Bolt and Stack. Unavailable data is still labelled. |

## Data, warnings and refresh

The rounded displayed percentage drives all graphics. A true zero is valid. An invalid read shows **DATA UNAVAILABLE** and a missing-value display. A valid reading with an unreported power state can show **POWER STATE UNKNOWN**. Status precedence is unavailable, full, charging, critical, low, then normal or unknown. Low and critical warning flags remain independent of power state. Thresholds are Tilo conventions. The widget requires the device's full flag to say **Fully charged**. [Scriptable Device API](https://scriptable.app/docs/reference/device/)

Targets count percentage points. For example, at 62% an 80% target is 18 points away. The widget does not read or modify the iOS charge limit. Voltage and Reserve visualize state of charge. Battery health, electrical measurements, remaining usage time, history, accessories and Low Power Mode detection are outside this release.

The widget requests a refresh after 5 minutes while charging, 10 minutes at low or critical charge, and 15 minutes otherwise. iOS schedules the actual refresh. This can delay changes when connecting or disconnecting power. The widget runs offline and uses no API keys, permissions or storage. [Scriptable refresh behavior](https://scriptable.app/docs/reference/listwidget/#refreshafterdate)

## Specification review

| PDF pages | Implementation |
| --- | --- |
| 1–16 | Twelve approved faces and reference hierarchy. Color and typography come from Original. Pure Energy layouts omit or reflow supporting metadata. |
| 17–22 | Exact 5×7 numerals and all nine 9×9 bitmaps. Four color modes and illumination presets, semantic state colors, and per-component glow multipliers. |
| 23–26 | Offline studio with simulated readings, two thresholds, targets, fill patterns, preview state, reset and JSON export. |
| 27–30 | Native provider uses independent power-state flags. Partial segments, exact matrix counts, full-ring cap and needle endpoints use one normalized percentage. |
| 31–39 | Device-sized native canvas with adaptive fitting, stable layout IDs and normalized settings. The Reserve arc dots are slightly under the nominal 3 pt to preserve gaps at the reference size. |
| 40–46 | Shared Original renderer, one standalone script, automated verification and twelve illustrative screenshot exports. The project owner confirmed physical iPhone testing is complete. Release sign-off remains pending. GitHub is the next widget design stage. |

## Release checklist

[Download all twelve browser previews](battery-previews.zip).

- [x] Standalone bundle, offline studio, installation and settings docs.
- [x] All 12 layouts, 9 bitmaps, 288 fixed appearance combinations and 101 charge values checked locally.
- [x] Preview board and individual browser screenshots.
- [x] Project owner confirmed physical iPhone testing is complete.
- [ ] Verify both sizes across physical iPhones, including Retina rendering, glow separation and tinted Home Screen behavior.
- [ ] Observe charging-state refresh delays and confirm offline behavior on an iPhone.
- [ ] Approve the release candidate. Tilo name availability remains pending.
