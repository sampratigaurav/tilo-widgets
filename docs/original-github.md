# Tilo GitHub · Original

Stage 3.5 implements thirteen Medium and Large widgets from the GitHub v1.0 design specification. The standalone uses GitHub's official APIs, Scriptable's native renderer, and locally stored configuration and cache. It has no paid Tilo service.

## Install

1. Copy the full [Tilo-GitHub.js](../dist/Tilo-GitHub.js) into a new Scriptable script named **Tilo GitHub**.
2. Run the script in the app. Choose **Preview with demo data** to see the design immediately, or **Set username** to save an account locally. Demo previews are labelled and use simulated activity.
3. For contribution layouts, use **Save or replace token** in the script's menu. Enter a read-only personal access token in the secure prompt. The app verifies the token owner's contribution-calendar access before replacing a stored token. Public profile and public repository cards work without a token.
4. Add a Medium or Large Scriptable widget, long-press it, choose **Edit Widget**, and select **Tilo GitHub**. A blank Parameter defaults to Medium Commit or Large Observatory. Enter a layout key or configuration JSON.
5. Download the [GitHub Studio](../dist/GitHub-Studio.html) and open it in a browser for offline previews. Copy its settings into the widget parameter. Simulated density never changes live data.

To preview a different layout or manage a second account in the app, change the `defaultParameter` JSON object at the top of the script. For example, set it to `{"layout":"atlas","accountId":"work"}`. The app menu identifies which Keychain account it will change. Each Home Screen instance can override that object through its Parameter field.

## Layouts

![Browser previews of all thirteen Tilo GitHub layouts](github-layouts.png)

| Family | Layout key and ID | Display |
| --- | --- | --- |
| Medium | `commit` · TG-M01 | Week-aligned contribution heatmap, total and five-tier legend. |
| Medium | `streak` · TG-M02 | Current and longest streak in the retrieved period, 28-day history and today status. |
| Medium | `pulse` · TG-M03 | A 7-, 14- or 30-day histogram with adaptive count scale. |
| Medium | `terminal-core` · TG-M04 | Username and four configurable profile or contribution metrics. |
| Medium | `orbit-code` · TG-M05 | Three interleaved annual orbits with active days, total and rate. |
| Medium | `repository` · TG-M06 | One selected repository, language and visibility, stars, forks, issues and sync age. |
| Medium | `signal` · TG-M08 | Today counter and trailing seven-day histogram. |
| Large | `observatory` · TG-L01 | Annual activity, current/longest streak, profile metrics and an optional goal. |
| Large | `chronicle` · TG-L02 | Twelve sequential monthly activity grids for a calendar year. |
| Large | `command-center` · TG-L03 | Four configurable tiles, 14-day histogram, optional featured repository and optional goal. |
| Large | `atlas` · TG-L04 | Circular contribution map with matrix total, active days and rate. |
| Large | `repository-hub` · TG-L05 | One to three independently linked repository cards. |
| Large | `discipline` · TG-L06 | Current streak, 30-day history, longest streak, period and monthly active days. |

Spectrum and repository-language aggregation are deferred. Small widgets show a size-selection message.

## Configuration

Public repository example with no token:

```json
{"layout":"repository","repositories":["sampratigaurav/tilo-widgets"]}
```

Two independent contribution widgets can use different `accountId` and `username` values. Never include a token in the configuration.

| Settings | Supported values |
| --- | --- |
| `layout` | One of the thirteen keys listed above. A mismatched family falls back to its own default. |
| `username`, `accountId` | GitHub login and local Keychain slot ID, respectively. Default slot is `default`. |
| `publicOnly`, `includePrivate` | Use only public REST, or explicitly allow a selected repository to be queried with the slot token. Both are false by default. Private repo access additionally depends on token permissions. |
| `repositories`, `repositorySort`, `featuredRepository` | An array of owner/repo strings (one for Repository, up to three for Hub), `manual`/`stars`/`updated`, and an optional owner/repo string for Command Center. |
| `period`, `year`, `weekStart` | `trailing-365-days` or `calendar-year`; optional past year for a calendar view; `sunday` or `monday`. Chronicle always uses the calendar year. |
| `intensityMode`, `fixedThresholds` | `github-relative`, `fixed`, or `binary`; four ascending integer thresholds starting at 1, default `[1,4,7,10]`. |
| `periodDays`, `partialSegments`, `minimumDigits` | Pulse 7/14/30 days; allow a partial histogram segment; Signal minimum 1/2 digits. High counts still fit. |
| `extendedHistory`, `allowUnfinishedCurrentDay`, `showLowerBoundIndicator` | Extra 365-day window for Streak and Discipline, pending-today treatment, and streak lower-bound indicator. |
| `modules` | Up to four of `annual-contributions`, `public-repositories`, `followers`, `following`, `current-streak`, `longest-streak`, `today`, `active-days`, `active-rate`. |
| `goals` | `{"enabled":true,"annualContributions":1500}` on Observatory or Command Center. Uses the current calendar year, even when the main face is rolling. The bar caps at 100%; the number can exceed it. |
| `palette`, `preset` | `white`, `lavender`, `ice-blue`, `phosphor`, `amber`, `crimson`; `classic`, `soft-glow`, `neon`, `night`. |
| `glow`, `brightness`, `roundness` | Fractions in ranges 0–1, 0.2–1, and 0–0.5. |
| Contribution visibility | `showToday`, `highlightToday`, `showInactivePixels`, `showFutureDates`, `showMonthLabels`, `showIntensityLegend`, `showTotalContributions`, `showLongestStreak`, `showExtraStreak`, `showAnnualTotal`, `reduceDenseGridGlow`. |
| Other visibility | `showHeader`, `showFooter`, `showUsername`, `showDataFreshness`, `showPublicRepositories`, `showFollowers`, `showFollowing`, `showLanguage`, `showStars`, `showForks`, `showOpenIssues`. |
| `pureDisplay` | Commit, Orbit Code, Chronicle and Atlas. Required data warnings remain visible. |
| `demo` | Explicit offline demo mode in Scriptable, labelled **DEMO**. |

The runtime accepts supported nested keys under `account`, `appearance`, `matrix`, `calendar`, `streak`, `activityChart`, `profile`, `chronicle`, `repositories`, `goals` and `content`. Top-level settings take precedence for overlapping keys. The studio exports the compact form.

## Authentication, data and refresh

- Contribution calendars require an authenticated GitHub GraphQL request. Start with a fine-grained token and the least access available, and use **Verify and save** to check whether it can read contributions. Select specific repositories only when you need private repo cards, with read access to metadata and issues as applicable. GitHub controls visibility, organization policy, and anonymized private contributions. No private repository access is requested by default. [GitHub GraphQL authentication](https://docs.github.com/en/graphql/guides/forming-calls-with-graphql) · [Contribution schema](https://docs.github.com/en/graphql/reference/users)
- The secure prompt stores the credential in local Scriptable Keychain. The widget sends the token only to GitHub's GraphQL endpoint and declines authenticated redirects. The studio has no credential field. **Remove token and authenticated cache** erases the selected slot and attempts to delete its authenticated cache. Replacing a token generates a new cache identity. [Scriptable Keychain](https://scriptable.app/docs/reference/keychain/)
- Public REST cards use public data independently of credentials. The issues list is paginated and entries with a pull-request marker are excluded. If pagination fails or exceeds the ten-page request budget, the metric displays as unavailable. Repository sync age comes from retrieval time. [GitHub issues API](https://docs.github.com/en/rest/issues/issues#list-repository-issues)
- The calendar preserves GitHub's date strings and uses UTC to choose the request cutoff for today. A confirmed zero, a missing day, and a future day are distinct. Incomplete totals and streaks show lower bounds or unavailable where appropriate. Longest streak refers to the retrieved period. Stale activity stays anchored to the original snapshot.
- Cache freshness is 30 minutes for activity, 60 for profile and repos, and 24 hours for completed historical years. Retry and rate-limit headers govern backoff. Invalid credentials and denied or missing resources suppress stale data in that context. The widget normally requests refresh after 30 minutes, and iOS decides when it reruns. [GitHub REST rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) · [Scriptable refresh](https://scriptable.app/docs/reference/listwidget/#refreshafterdate)

## Specification review and validation

| PDF pages | Implementation |
| --- | --- |
| 1–18 | Seven Medium and six Large faces, including adjustable Hub cards and per-card native tap targets. The board uses a deterministic synthetic dataset, so its sample totals differ from the PDF. |
| 19–25 | Exact palette tiers and nine 9×9 bitmaps, shared 5×7 digits, component glow reductions, physical pixel alignment, and minimum contrast for active tiers. |
| 26–29 | Offline customization studio, period and module selection, optional year goals, multi-repository ordering and pure artwork. |
| 30–36 | Official REST and GraphQL, validated input and partial data, Keychain-only credentials, separate cache scopes, bounded public pagination, period arithmetic and runtime backoff. |
| 37–46 | Stable layout keys, supported settings, one standalone bundle, shared native canvas. The Large frame is estimated from device dimensions because Scriptable does not expose the actual frame. Ring cores can shrink locally to preserve separation. |
| 47–52 | Automated rendering and data/security checks, live public REST smoke test and offline browser verification. The project owner confirmed live authenticated contributions and iPhone verification. Release sign-off is pending. Calendar is the next design stage. |

## Release checklist

[Download all thirteen browser previews](github-previews.zip).

- [x] Standalone Scriptable bundle and offline studio.
- [x] Installation, parameters, token setup/removal and limitations documented.
- [x] Browser previews captured for all thirteen layouts.
- [x] Public REST verified live for repository stats and profile data.
- [x] Mocked GraphQL, cache isolation, true issue counts, rate handling, all 312 fixed appearance combinations, and native render/tap setup checked locally.
- [x] Project owner confirmed live authenticated contribution data on iPhone.
- [x] Project owner confirmed physical iPhone verification is complete.
- [ ] Verify explicitly selected private repositories if used.
- [ ] Validate Medium and Large on physical iPhones, multi-account Keychain behavior, tinting, real refresh intervals, performance and independent repository-card taps.
- [ ] Approve the release candidate. Tilo name availability remains pending.
