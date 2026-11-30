# Stage 4B completion report

Reference and integration base are both `fc3512901820087dcd67e15845f234ac602e9661`. The pinned Original fixture is byte-identical. SHA-256 `85c1239ad1adece9b45ffc3e47b71cddc6a4842e11e1fdf3c6319f04b3aa918b`. The reference fixture covers 159 layout IDs, their family defaults and their recorded drawing commands.

## Specification analysis and delivery

| PDF page | Implementation |
| --- | --- |
| 1–2 | Verified the pinned baseline, ten-category manifest, adapters and Original fixtures. Established an isolated branch from the same commit. |
| 3 | Added the version 1 contract, static registry and resolver under `src/themes/`. Layout slugs have a static allowlist checked against all category registries. Production registers Original only. |
| 4 | Migrated configuration, face, native and Studio modules for all ten categories. The Theme control and adapters use one effective theme per preview or widget render. Countdown reuses its resolved theme across event selection. |
| 5 | Added LED and layout dispatchers, kept Repository Hub links and retained existing storage shapes. Updated Life and Countdown instance handling and tested their backups. |
| 6 | Rebuilt the ten Scriptable bundles and ten Studios with the existing build. The four Phase 1 bundles match the baseline byte for byte. |
| 7–8 | Ran the engineering gates below and retained separate on-device acceptance. |

The tracked changes cover `src/themes/{original,contract,registry,resolver,layouts}.js`, `src/rendering/{drawing,overrides}.js`, `src/platform/browser/theme-control.js`, the ten `src/widgets/<category>/{config,face,native,studio}.js` sets, Battery’s model, Year’s components, Countdown’s selection/setup/storage, Life’s storage, all ten `studio/*.html` templates and all twenty Original outputs listed in `scripts/original-entries.cjs`. Test changes cover `scripts/check-studios.cjs`, `test/original-compatibility.test.cjs`, `test/theme-engine.test.cjs` and the test-only theme fixture. See the complete list with `git diff --name-only fc35129 HEAD` on the implementation branch.

## Engineering acceptance

| Gate | Result | Evidence |
| --- | --- | --- |
| G1 Contract | Pass | Validated maps, bounds, registry ordering, copies and deep freeze, isolated catalog and fallback, allowed slugs, and rejected LED and layout output. |
| G2 Original | Pass | Implicit and explicit Original each match all 159 committed hashes. Clock precedence tests cover modular default, preset, edition, custom color and numeric overrides. |
| G3 Theme path | Pass | The injected theme changes pixels, the background and text style, exercises LED and Clock layout replacement, and preserves Clock and Countdown model values. |
| G4 Adapters | Pass | Matched ordered native and browser paint records with equal frame and density. Generated Scriptable stubs passed all ten categories, Hub slices and links, and an unsupported-family placeholder. |
| G5 Studio | Pass | Ten production and ten injected offline Chrome checks. Covered initial draw, theme and layout changes, repaint, explicit Original, effective-ID JSON round trips, invalid recovery and public export shape. |
| G6 Stored data | Pass | Legacy Life and Countdown read without rewriting, saved IDs round-trip, invalid overrides resolve to Original, missing references retain setup behavior and corrupt versions recover. Existing provider, privacy and cache suites also pass. |
| G7 Packaging | Pass | Repeated clean build produced equal bytes for all 24 artifacts, four Phase 1 artifacts match the baseline, and production contains no fixture theme. No runtime dependency added. |
| G8 iPhone | Pending | No physical device was available in this implementation session. Earlier Original device reports do not verify this integration. |

## Commands and outcomes

Node `v22.23.3`. The baseline passed `npm run check:dist`, `npm run build`, a second `npm run check:dist`, `TZ=America/New_York npm test`, `TZ=Asia/Kolkata npm test` and `npm run check:studios`. Both baseline suites passed 92 tests and all ten Studios opened offline.

Final verification ran `npm run build`, `npm run check:dist`, `TZ=America/New_York npm test`, `TZ=Asia/Kolkata npm test`, `npm run check:studios`, `npm run check:studios -- --themes` and `git diff --check`. Each suite passed 100 discovered tests and both Studio runs passed all ten categories. A clean temporary copy rebuilt without a `dist` directory, then rebuilt again and compared all 24 generated files byte for byte. The fixture and legacy bundles were compared to the baseline with `cmp`.

## Device acceptance and release boundary

Verify Clock and Battery in Small and Medium. Verify the remaining representative families, including Large Calendar, GitHub, Countdown and Life. Check a glow preset, Retina sharpness, clipping, tinted appearance, GitHub repository taps, Calendar permission revocation, Weather offline and denied location, and saved-instance recovery. Browser and command equivalence are engineering evidence. WidgetKit scheduling and font rasterization require physical testing.

Stage 4A licensing, provider terms and release work stay on the [release checklist](release-checklist.md). Stage 5 themes remain outside this implementation.
