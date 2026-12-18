# AI-assisted review and fixes

Phases 9 to 13 (unit pages, floor plans, visual refinement, accessibility
and performance, testing and documentation) were built with an AI coding
assistant working in this repository. The developer set the scope of each
phase from the project plan, decided open questions, and had each phase
committed only after its checks passed.

This record lists the defects found along the way: what was wrong, how it
was caught, and how it was fixed. It is meant to show the verification
process, not only the result.

## Defects found and fixed

| # | Defect | How it was found | Fix | Commit |
| --- | --- | --- | --- | --- |
| 1 | "View on floor map" on every unit page returned **404**. The link used `?unit=205`, and registering the `unit` post type makes `unit` a WordPress query variable. | Driving the link in a headless browser in Phase 11. The Phase 9 test only checked that the link existed. | Renamed the parameter to `?apartment=`. The unit page test now follows the link and requires HTTP 200. | `7658e46` |
| 2 | On phones the page was 617 px wide. The scrolling map's minimum width stretched its CSS grid column, because a `1fr` track does not shrink below its content. | Measuring `scrollWidth` with real mobile emulation. An earlier plain screenshot looked cut off for an unrelated reason (Chrome's minimum window width). | `grid-template-columns: minmax(0, 1fr)` and `min-width: 0` on the map panel. | `7658e46` |
| 3 | Map units and "View details" links failed WCAG 2.5.3 (label in name): their accessible names did not contain their visible text. | Lighthouse and axe-core. | Names now contain the visible text; links add hidden text ("View details for Unit 101") instead of replacing it. | `43af28e` |
| 4 | The map units still failed after fix 3. axe joins separate SVG `<text>` elements without spaces ("1011 bedAvailable"), and an SVG `<title>` was counted as visible text. | Reading axe's failure message for one node. | Removed the `<title>` and ended each SVG label with a space, which SVG collapses when drawing (verified: label positions unchanged). | `43af28e` |
| 5 | Four colours failed contrast: corridor label (4.49:1), hero eyebrow at 85% opacity (4.32:1), select borders (2.40:1), amenity icons (2.79:1). | axe could not measure text inside SVG or over gradients, so the ratios were computed from the CSS colours. | Darkened each to a passing on-palette colour. | `43af28e` |
| 6 | Unit pages lazy-loaded their main image (the floor plan), delaying the largest paint. | Lighthouse `lcp-discovery-insight`. | Eager loading with `fetchpriority="high"`. | `43af28e` |
| 7 | Archive pages set `og:url` to the first post in the list. | Inspecting the metadata on every page type. | `og:url` only on the front page and single pages. | `43af28e` |
| 8 | Imported JavaScript modules loaded without a version string, so browsers could keep old code after an update. | Reviewing the module request chain flagged by Lighthouse. | Bundled with esbuild into one versioned file. | `43af28e` |
| 9 | The selection panel was a live region, so screen readers read the whole panel, including floor plan descriptions, on every selection. | Review of the live regions. | Panel no longer live; a separate region announces one sentence. | `43af28e` |
| 10 | A failed first load moved keyboard focus to "Try again" without any user action. | Review of the new error state before testing. | Focus moves only when a retry fails again. | `7658e46` |
| 11 | Cards and screen reader labels said "1 bedrooms". | Mobile screenshot review. | Shared label helpers with correct plurals. | `7658e46` |
| 12 | Door swings in the generated floor plans crossed toilets, sinks and room labels. | Looking at every rendered plan. | Moved doors, fixtures and labels; re-rendered and re-checked all six. | `530a67d` |
| 13 | Only one of six floor plans was regenerated as WebP. An unquoted variable holding six IDs reached WP-CLI as one argument in zsh. | The script reported "1 of 1" and the files were still PNG. | Passed the IDs explicitly; all six confirmed as WebP. Process error, no code change. | none |
| 14 | On the live site, phones showed a layout shift (CLS 0.044): the menu rendered open, then collapsed when its script loaded. | Lighthouse against the deployed GitHub Pages site; it did not occur locally, where the script loaded before first paint. | A one-line script in `<head>` adds a `js` class before first paint; the collapsed-menu CSS keys off it. CLS 0 in six live runs. | Phase 14 |
| 15 | After the UI pass, mobile Lighthouse fell to 83 (TBT 670 ms). The hero's `clip-path` reveal repainted the whole hero, including its full-cover contour SVG, on every frame. | Lighthouse on the local static export before redeploying. Removing the reveal or the contours each fixed it, which isolated the interaction. | Gave the illustration its own compositing layer. Mobile back to 100, TBT 0 in three runs. | UI pass |
| 16 | The floating header first put the Menu button after the navigation in the DOM, so on phones Tab moved from the button past the open drawer. | Reading the markup against the focus order before testing. | Button back before the navigation, as before; flex `order` handles the mobile layout. | UI pass |
| 17 | axe reported a contrast failure on the hero's unit card at 390 px. It ran mid-animation, while the card was still fading in. | Re-running showed it depended on timing; the finished colours pass. | The axe helper waits for one-off animations to finish. Contrast of text over the new background motif was calculated by hand. | UI pass |

## Checks that changed conclusions

- The first Lighthouse run of the home page on mobile scored Performance 75
  with 1.4 s of blocking time. Re-runs, including runs with images or the
  explorer script blocked, scored 100 with 0 ms. It was a cold start, so
  only medians of repeated runs are recorded.
- A unit page's LCP was 0.98 s before fix 6 and 1.13 s after, within the
  run-to-run variation on this machine. The fix is kept because it is
  correct practice and passes the LCP discovery audit; it is not claimed
  as a speed improvement.
- The browser tests were checked for sensitivity by deliberately breaking
  the rent filter. The suite failed on the affected case and passed again
  after the revert (see [testing.md](testing.md)).

## Decisions left to the developer

- Whether the deployed demo should be indexed by search engines.
- Testing with VoiceOver or another screen reader before any accessibility
  conformance claim.
- Adding a `LICENSE` file.
- Removing WordPress's default sample post and page from the database.
