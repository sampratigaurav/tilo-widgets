# Tilo Life · Original

Stage 3.10 adds 30 Small, Medium and Large layouts that show civil age, elapsed time, birthdays and optional milestones. **Age**, **Existence** and **Atlas** are the defaults for Small, Medium and Large. A visualization horizon is optional. The app never estimates lifespan.

## Install and set up

1. Copy [Tilo-Life.js](../dist/Tilo-Life.js) into a new Scriptable script named **Tilo Life**.
2. Run it in Scriptable. Choose **Create Life profile**, enter a birth date in `YYYY-MM-DD` format, and confirm the timezone. The profile keeps that timezone until you edit it.
3. Use **Preview live** or **Preview fictional sample** and select a layout key. To use a horizon layout, choose **Choose visualization horizon**. The Century layout has its own confirmation for a fixed 100-year range.
4. Add a Small, Medium or Large Scriptable widget to the Home Screen. Choose **Tilo Life**, then enter a layout key or paste appearance JSON from [offline Life Studio](../dist/Life-Studio.html).
5. Optionally copy appearance JSON and use **Save widget instance** to reuse it by ID, or choose **Manage milestones** to add private timeline entries.

```json
{"layout":"existence","appearance":{"palette":"lavender","preset":"soft-glow"}}
```

Use `{"instanceId":"home-age"}` for a saved instance or `{"layout":"life-calendar","demo":true}` for the fictional sample.

## Layouts

| ID | Size | Parameter | Display |
| --- | --- | --- | --- |
| TL-S01 | Small | `age` | Completed years with matrix numerals |
| TL-S02 | Small | `years-mini` | Literal years and current-year marker |
| TL-S03 | Small | `orbit-mini` | Annual ring and continuous progress marker |
| TL-S04 | Small | `days-lived` | Completed civil days |
| TL-S05 | Small | `weeks-lived` | Completed continuous seven-day periods |
| TL-S06 | Small | `chapter` | Chapter number and current-decade strip |
| TL-S07 | Small | `birthday` | Birthday icon and next birthday or Today |
| TL-S08 | Small | `mosaic` | 100-cell fractional horizon artwork |
| TL-S09 | Small | `decade-mini` | Ten age labels in the current decade |
| TL-S10 | Small | `moment` | Present-focused age and optional message |
| TL-M01 | Medium | `existence` | Age and annual grid or current-year strip |
| TL-M02 | Medium | `years` | Chronological annual cells |
| TL-M03 | Medium | `months` | Birthday-year columns of monthly intervals |
| TL-M04 | Medium | `decades` | Chronological decade blocks |
| TL-M05 | Medium | `orbit` | Annual ring and optional horizon percentage |
| TL-M06 | Medium | `journey` | Chronological arc with continuous marker |
| TL-M07 | Medium | `perspective` | Years, months, weeks and days |
| TL-M08 | Medium | `birthdays` | Completed birthdays and next-age marker |
| TL-M09 | Medium | `chapters` | Three milestones around Today |
| TL-M10 | Medium | `continuum` | 20 × 5 fractional artwork |
| TL-M11 | Medium | `now` | Age and current birthday cycle |
| TL-M12 | Medium | `duality` | Complementary elapsed and remaining grids |
| TL-L01 | Large | `life-calendar` | Birthday-year or continuous week calendar |
| TL-L02 | Large | `atlas` | Age, chapter, time grid and four statistics |
| TL-L03 | Large | `century` | 100 literal annual cells with confirmation |
| TL-L04 | Large | `chronicle` | Five dated entries and a single Today marker |
| TL-L05 | Large | `decades-dashboard` | Adaptive decade panels |
| TL-L06 | Large | `eternity` | Literal years and normalized progress rings |
| TL-L07 | Large | `seasons` | Monthly anniversaries in three bands |
| TL-L08 | Large | `reflection` | Age, birthday cycle and optional memory, goal and message |

[Launch board](life-layouts.png) · [Individual layout previews](life-previews.zip).

## Timing, appearance and privacy

- **Civil anniversaries** — Age and completed months advance on birthday-anchored intervals. Month-end intervals return to the original day when possible. Set February 28 or March 1 as the nonleap birthday policy. The birth date uses calendar days in the selected timezone, including around daylight-saving changes.
- **Birthday and week counts** — On the anniversary, Birthday and Now display **TODAY**. The underlying next birthday stays strictly in the future. Birthday-year rows contain 52 full-week intervals and a final one- or two-day interval. The Weeks Lived total independently divides all civil days by seven.
- **Optional horizon** — There is no default horizon in a live profile. Set a preset or any whole number from 1 to 150. Age continues beyond it while the horizon artwork stays complete. Percentages default to off. The gallery opts in to match the specification’s flagship examples.
- **Appearance** — Six LED editions, four illumination presets, 16 exact bitmap icons, 13 pure artwork modes, six traversal orders for normalized grids, and optional future cells, current markers and milestones. Literal calendars preserve chronological order and can mark decade boundaries. Dense layouts switch to grouped year cells below a three-physical-pixel pitch. Labeled layouts identify the grouping.
- **Milestones and messages** — Visibility, custom color, icon and achievement are stored with the milestone. Dates classify timeline entries as memories, present or future. Achievement is set manually. Colliding overlays share a cell, and their source dates stay in the profile.
- **Storage and exports** — Profile, milestones, instances and settings commit together as recoverable snapshots under `Tilo/Life/backups/`. Rendering only reads local data. **Copy appearance only** and Studio omit birth dates, horizons, milestone titles and message text. Private profile export requires confirmation. **Delete profile and backups** removes the local Life directory after confirmation. There are no network, account, location, calendar, Health or analytics dependencies.

## Specification analysis

| PDF pages | Design and implementation |
| --- | --- |
| 1–35 | All 30 layouts, their stable IDs, three reference canvases and a gallery of fictional examples. Uniform scaling preserves proportions. |
| 36–43 | Original monochrome tokens, green present and lavender/blue milestone semantics, per-element glow and all 16 supplied 9 × 9 masks. Phosphor uses a separate present marker. |
| 44–48 | Offline Studio with simulation and appearance-only export, 13 pure modes and distinct literal and normalized visualizations. |
| 49–54 | Local profile and instance validation, migration and recovery. A single civil-date snapshot drives age, anniversaries, next birthday, partial week intervals, milestones and horizon math. |
| 55–72 | Native Retina drawing, density fallback, shared configuration and standalone packaging. Default age layouts work without a horizon, while Century has a separate fixed-range confirmation. |
| 73–83 | Automated fixtures, standalone and storage tests, launch artwork, and a physical-device checklist. The project owner confirmed that Life works on iPhone. |

The PDF’s fictional reference profile has 24 completed years, chapter 25, 288 completed months, 8,766 civil days, and 1,252 full continuous weeks plus two days. The explicitly selected 90-year horizon spans 32,873 days and is 26.67% elapsed. The gallery uses **TODAY** on the reference birthday. The strictly next birthday remains 365 days away.

## Runtime and release

Life recalculates from the current clock whenever it runs. It requests the next local civil boundary or an hourly recovery refresh. iOS controls actual scheduling. [Scriptable refresh documentation](https://docs.scriptable.app/listwidget/#refreshafterdate).

Exact birth time, cloud sync, shared profiles, Apple Calendar import, Health integration, push notifications, Lock Screen widgets and Apple Watch remain outside v1.0.

Run `npm run build`, `npm run check:dist` and `npm test`. Release sign-off and name availability remain pending. Spend remains ₹0.
