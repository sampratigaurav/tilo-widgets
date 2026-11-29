# Tilo Weather · Original

Stage 3.2 implements ten Small and Medium layouts from the Weather v1.0 specification. The widget uses native Scriptable drawing and obtains model-derived weather from Open-Meteo. The offline studio and screenshots use illustrative data.

## Install

1. Copy the complete [Tilo-Weather.js](../dist/Tilo-Weather.js) into a new Scriptable script named **Tilo Weather**.
2. Run it once for a Medium Atmos preview with Bengaluru weather. To preview another configuration in the Scriptable app, set the object on the `defaultParameter` line near the top of the script.
3. Add a Small or Medium Scriptable widget to the Home Screen. Long-press it, choose **Edit Widget**, and select **Tilo Weather**. A blank Parameter defaults to Atmos Mini on Small and Atmos on Medium.
4. Enter a layout name such as `forecast` or `rain-gauge`, or paste JSON into **Parameter**. Each widget can have its own city, units and appearance.
5. Download [Weather Studio](../dist/Weather-Studio.html) and open it in a browser. It works offline. Choose a layout, change the sample controls, and copy the configuration. Sample values are omitted from the exported JSON.

## Layouts

![Illustrative browser previews of all ten Weather layouts](weather-layouts.png)

| Size | Layout and ID | What it displays |
| --- | --- | --- |
| Medium | Atmos · `atmos` · TW-M01 | Large current temperature, weather icon, location, condition and daily high/low. Optional feels-like, rain chance and sunrise/sunset. |
| Medium | Forecast · `forecast` · TW-M02 | Current summary and either six future hourly slots or five local calendar days starting tomorrow. |
| Medium | Thermal · `thermal` · TW-M03 | 12 or 24 future temperatures, a ten-segment chart, labelled scale and extrema with local times. |
| Medium | Rain Radar · `rain-radar` · TW-M04 | Exact next-hour precipitation probability and six hourly probability columns. Optionally use partial segments. |
| Medium | Solstice · `solstice` · TW-M05 | A 49-pixel daylight arc, sun marker, next solar event countdown and today's event times. |
| Medium | Observatory · `observatory` · TW-M06 | Current weather and four configurable modules. The default modules are rain chance, humidity, wind and daily maximum UV. |
| Small | Atmos Mini · `atmos-mini` · TW-S01 | Stacked icon and temperature, with optional location and daily range. |
| Small | Sky · `sky` · TW-S02 | A large Adaptive Atmosphere icon with optional labels and pure-icon mode. Required data status stays visible. |
| Small | Rain Gauge · `rain-gauge` · TW-S03 | Exact next-hour probability with a clockwise 40-pixel ring or a 100-dot matrix. |
| Small | Horizon · `horizon` · TW-S04 | Compact 31-pixel daylight arc, sunrise/sunset and next-event countdown. |

Celsius and Micro Station are deferred in the design. Celsius temperature units are supported across the collection.

## Configuration

A named layout uses its default family. A mismatched Home Screen size selects its own default layout. Invalid JSON also uses defaults.

```json
{"layout":"forecast","forecastMode":"daily","location":{"mode":"fixed","name":"Mumbai, India"},"units":{"temperature":"C","timeFormat":"24h"}}
```

For coordinates, set `location.mode` to `coordinates` and provide numeric `latitude` and `longitude`. A `name` is optional. Fixed-city lookup uses the provider's top match. Use a country or region qualifier, or use coordinates if the city is ambiguous. The provider resolves the location timezone by default. A valid IANA `timezone` override changes the time and day grouping. An invalid override displays **TIMEZONE AUTO**.

For device location, use `{"location":{"mode":"device"}}` as the script's `defaultParameter`, run the script in the app, and allow Scriptable to access location. Device coordinates are rounded to two decimal places before the forecast request. A previously permitted rounded point can be used for up to six hours and is labelled **SAVED LOCATION**. Set `allowCachedLocation` to `false` inside `location` to disable recovery from a saved point. Denied or missing location without a saved point shows **LOCATION REQUIRED**. Set a fixed city to use the widget without location permission.

| Fields | Values |
| --- | --- |
| `colorMode` | `monochrome`, `custom`, `adaptive`, `instrument`. Sky defaults to adaptive. The rain and solar layouts default to instrument. |
| `edition`, `color` | `white`, `lavender`, `ice-blue`, `phosphor`, `amber`, `crimson`. A custom `#RRGGBB` overrides a named edition in Custom mode. |
| `preset` | `classic` (0% glow, 100% brightness), `soft-glow` (45%, 100%), `neon` (85%, 100%), `night` (15%, 45%) |
| `glow`, `brightness`, `roundness` | Fractions in ranges 0–1, 0.2–1, and 0–0.5 |
| `showInactivePixels`, `automaticNightMode`, `useDayNightVariants` | Booleans. Automatic Night is off by default. Day/night icon variants are on. |
| `forecastMode`, `thermalHours`, `gaugeMode` | `hourly` or `daily`; `12` or `24`; `ring` or `matrix` |
| `showLocation`, `showTemperature`, `showCondition`, `showHighLow`, `showFeelsLike`, `showRainProbability`, `showConditionIcon` | Optional booleans where supported. The studio exposes the controls for the current layout. |
| `showScale`, `showExtrema`, `showTimeLabels` | Thermal booleans |
| `showSunrise`, `showSunset`, `showCountdown`, `showDaylightDuration` | Solar booleans. Atmos also supports optional sunrise and sunset labels. |
| `pureIcon`, `partialSegments`, `showDataAge` | Sky artwork mode, Rain Radar segment mode, and optional provider model timestamp. Status messages for stale, partial or unavailable data are automatic. |
| `units` | `temperature`: C/F; `windSpeed`: km/h, mph, m/s; `precipitation`: mm/in; `pressure`: hPa/inHg; `visibility`: km/mi; `timeFormat`: 24h/12h |
| `metrics` | Up to four Observatory module keys. See the list below. |

Observatory keys are `precipitationProbability`, `humidity`, `windSpeed`, `uvIndexMax`, `pressure`, `cloudCover`, `sunrise`, `sunset`, `windGusts`, `visibility` and `precipitationAmount`. Wind direction reports where the wind comes from. Missing measurements display a dash. Rain chance and precipitation amount have separate units and modules.

## Provider, privacy and refresh

- Weather data is provided by [Open-Meteo](https://open-meteo.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Tilo reformats the data, converts units and maps condition codes to pixel icons. City lookup uses Open-Meteo's geocoder with [GeoNames](https://www.geonames.org/) location data. The widget credits and links to Open-Meteo.
- The free endpoint is for non-commercial use. The published limits are under 10,000 calls per day, 5,000 per hour and 600 per minute, with limits also applied by IP and application. Commercial deployment requires a suitable provider plan or separately reviewed hosting arrangement. This candidate uses public endpoints without credentials and incurred ₹0. [Open-Meteo terms](https://open-meteo.com/en/terms)
- Requests send city names for city lookup and coordinates for weather. Forecast cache and optional saved device location are stored locally by Scriptable. The saved-location setting controls subsequent recovery. The studio sends no network requests.
- The widget requests a refresh after 15 minutes. iOS decides actual refresh timing. Cached data under 30 minutes old is reused. If a forecast request fails, earlier data can be shown with its age up to six hours after download. A failed request with no valid cache shows **DATA UNAVAILABLE**. Past hourly slots are omitted, and the provider's model timestamp is kept separate from the fetch time.
- Rain Radar displays forecast precipitation probability for an hourly interval ending at the labelled time. It has no radar imagery or storm warnings. Solstice and Horizon use normalized daylight progress, with tomorrow's actual forecast sunrise after sunset. Missing solar times are shown as unavailable. [Forecast variable definitions](https://open-meteo.com/en/docs)

## Specification review

| PDF pages | Implementation and interpretation |
| --- | --- |
| 1–13 | All ten layouts follow the approved information hierarchy. Medium faces use columns and full-width strips or charts; Small faces retain one main readout. Preview data is clearly labelled. |
| 14–17 | Weather reuses Clock’s Original theme, native renderer, square LEDs and numerals. It adds the exact 13 weather bitmaps, degree and percent glyphs, and a centered minus. Dense chart segments use reduced glow, while the solar arc uses calculated geometry. |
| 18–20 | The offline studio includes every launch layout, all icon previews, color and illumination controls, sample inputs, unit controls, layout-specific options, reset and JSON export. Alternate modes include five-day Forecast, 24-hour Thermal, pure-icon Sky and matrix Rain Gauge. |
| 21 | The shared renderer fits reference proportions to estimated widget frames and snaps LED edges to the display scale. Some spacing is adjusted around optional and mandatory labels. Exact native frame and glow fidelity require device testing. |
| 22–25 | The provider normalizes temperature, hourly/daily forecasts and solar data. It uses Unix timestamps for timezone-aware formatting and an explicit status hierarchy. Unknown condition codes use the fallback icon. No polar state is inferred from missing data. |
| 26–33 | Stable layout IDs and registry defaults are implemented. The runtime accepts compact JSON with nested location and unit settings. Its flat appearance and layout controls are documented here. One standalone file contains the production renderer and provider. |
| 34–36 | Automated, live-provider smoke and offline browser checks passed. The ten screenshots are browser previews. The project owner confirmed iPhone testing is complete. Year is the next design stage. |

## Release checklist

[Download all ten browser previews](weather-previews.zip).

- [x] Standalone Scriptable bundle, offline studio, preview board, and one screenshot per layout.
- [x] Provider terms and attribution reviewed for non-commercial testing.
- [x] All 13 bitmaps, 240 fixed appearance combinations, alternate modes, units, solar math, provider cache, missing data and denied-location behavior covered locally.
- [x] Live forecast request and normalization checked for Bengaluru.
- [x] Project owner confirmed Weather testing is complete on their iPhone.
- [ ] Test Small and Medium on multiple physical iPhones, including Retina sharpness and light, dark and tinted Home Screen modes.
- [ ] Test prompt and saved-location recovery in Scriptable, and confirm Airplane Mode, refresh timing, rendering speed and memory on-device.
- [ ] Confirm forecast presentation in multiple locations, approve the candidate and complete name availability before public launch.
