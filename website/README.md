# Tilo website · Stage 5.5 preview

The site is an isolated static Astro package. The Stage 4B widget package, provider integrations, storage and bundled scripts are unchanged. Original is the only selectable widget theme. Cute, Retro, Terminal and Minimal have editorial collection pages and separate website palettes.

## Run it locally

Use Node from `.node-version`. Run the following from the repository root.

```sh
npm ci --prefix website
npm exec --prefix website -- playwright install chromium webkit
npm run build --prefix website
npm run preview --prefix website -- --host 127.0.0.1
```

For development use `npm run dev --prefix website`. To use an installed local Chrome binary instead of Playwright Chromium for rendering, set `CHROME_BIN`. Playwright WebKit remains the mobile browser test target. Builds stage the exact checked-in standalone files. Set `TILO_BASE` for a site under a dedicated path.

## What the build does

- Validates the existing root distribution and reads all ten category registries and the pinned compatibility fixture.
- Bundles one browser adapter per category. GitHub, Weather and Calendar projections use the existing pure provider functions from the root source. The build refuses native setup and I/O imports.
- Renders 159 content-addressed images in Chromium from real shared drawing commands. Samples are fictional. Catalog records carry dimensions, alternative text, Preview SHA-256 and command digests.
- Builds 196 local P0 routes, including all 159 detail routes and a custom 404. The post-build audit checks internal links, preview and download hashes, noindex, and compressed JavaScript budgets.
- Stages byte-identical candidate scripts and offline Studios. The preview includes a download manifest with the checked Git revision. Candidate files require a protected environment if hosted. Public mode is gated pending a verified, approved release.

The site uses system fonts and no runtime external APIs. Appearance and the last validated Studio draft use separate `tilo.web` storage keys. Studio sample inputs stay transient. Downloads and private native data use separate flows.

The compact logos and favicon files come from the Tilo Widgets Brand Kit. The preview uses the design system’s system-font fallback. Its category guides link to the checked-in configuration references. The final setup photography and device instructions should be reviewed alongside the iPhone matrix.

## Specification choices

Stage 5.1 defines the free, account-free P0 product. Stage 5.2 supplies palette roles, typography, spacing, interaction and accessibility. Stage 5.3 defines the 16 P0 page types and their responsive behavior. Stage 5.4 supplies Astro, repository isolation, build-time catalog generation, static-first routing, shared model adapters and release gates. My Designs, About, Roadmap and the other P1 features remain in the next phase.

Verification commands are `npm run check --prefix website`, `npm run test --prefix website` and `npm run test:e2e --prefix website`. For widget regression, run the root build check, both timezone suites and both offline Studio modes.

The automated suite checks all five collection palettes at 320 px, keyboard and menu focus, gallery filtering and history, category switching, settings validation, the Clock catalog-to-Studio image match, and the installation handoff. Local performance samples can catch regressions. Production field measurements and a manual screen-reader review remain release evidence.

## Release gates

This implementation does not configure hosting, publish files, tag a release, or change provider terms. Host-level access must be verified for every preview hostname and direct asset URL before uploading candidate files. Original project licensing, Weather terms, complete real-iPhone installation and rendering checks, manual accessibility review and production approval remain separate. See [the release checklist](../docs/release-checklist.md).
