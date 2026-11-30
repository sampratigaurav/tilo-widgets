# Tilo Original release checklist

## Verify a clean checkout

- Run `npm run build`, `npm run check:dist`, `npm test`, and `npm run check:studios`.
- Confirm the compatibility test covers all 159 Original layouts. Layout IDs are scoped by category. Existing slugs, family defaults, configuration formats, and Scriptable storage keys are compatibility contracts.
- Confirm the four Phase 1 download links still work.

## Check a physical iPhone

- Paste the generated Clock and Battery scripts into Scriptable and install supported Small and Medium layouts. Compare them to the Studios at the default settings and with a glow preset.
- Preview the remaining categories across their supported sizes, including Large Calendar, GitHub, Countdown, and Life. Check clipping, Retina sharpness, and Home Screen tinting.
- Check GitHub account isolation and repository-card taps, Calendar source selection and permission revocation, and Weather’s denied-location and offline states.
- Open existing Life and Countdown libraries and verify that existing instances still resolve. Verify setup, privacy controls, and recovery with sample profiles and events.

## Prepare the tagged release

- Confirm the project license and preserve the vendored Astronomy Engine license in the source distribution.
- Resolve the Weather provider choice for the intended distribution. The current guide documents non-commercial testing.
- Attach the ten standalone scripts and ten offline Studios from the manifest to the tagged GitHub Release. Keep the legacy branch download paths available.
