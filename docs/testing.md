# Testing

Four suites check the site from the outside, over HTTP and in a real browser.
None of them needs WordPress test scaffolding. They run against any
installed copy of the site, which is also how the fresh setup was verified.

| Suite | Command | Needs | Checks |
| --- | --- | --- | --- |
| API | `scripts/test-api.sh [base-url]` | curl, Python 3 | 15 |
| Unit pages | `python3 scripts/test-unit-pages.py [base-url]` | Python 3 | 12 units |
| Browser | `npm run test:browser` | Node 22, Chrome, `npm install` | 18 |
| Idempotency | `scripts/test-idempotency.sh /path/to/wordpress` | WP-CLI | 5 |

`npm test` runs the first three. The default base URL is
`http://aspen-ridge-living.local`. The browser tests read `BASE_URL` and use
Chrome from `/Applications/Google Chrome.app` unless `CHROME_PATH` is set.

The API and unit page suites expect the seeded data set (12 units).

### Testing the static demo

The static export has no PHP, so its API is the snapshot `api/units.json`.
Pass that URL and the unit page and browser suites work against it:

```bash
B=https://aweksha.github.io/aspen-ridge-living
python3 scripts/test-unit-pages.py $B $B/api/units.json
BASE_URL=$B API_URL=$B/api/units.json npm run test:browser
```

With `API_URL` set, the browser tests read the snapshot and apply the API's
documented filter rules themselves to get the expected results. The API
suite does not apply: there is no server to validate parameters.

## What each suite covers

**API** (`scripts/test-api.sh`): every list filter with its expected count,
combined filters, a single unit, a missing unit (404), and invalid floor,
status and rent values (400).

**Unit pages** (`scripts/test-unit-pages.py`): for every unit from the API,
the page loads with the same rent, floor, status, specs and amenities; the
"View on floor map" link loads; previous and next links are in unit order;
and the floor plan has the right orientation, alt text, `srcset` and
caption, or the placeholder when no plan is set.

**Browser** (`tests/browser/`), in headless Chrome over the DevTools
protocol:

- Each floor shows its six units on the map and in the cards, matching the
  API.
- Seven filter combinations on both floors: the units highlighted on the
  map, the cards and the count all equal what the API returns for the same
  filters.
- Selecting each unit shows its API data in the details panel, with a link
  to its page; `?apartment=205` opens Floor 2 with Unit 205 selected.
- Keyboard: one tab stop for the map; arrow keys, Home, End and Enter;
  units that do not match the filters are skipped; selection is
  announced.
- Empty state: suggests the other floor, switches to it, and resets.
- With the API blocked: an error with "Try again", no focus change on first
  load, and recovery by keyboard after the API returns.
- At 390 px: no horizontal overflow, the menu opens and closes with Escape,
  and the floor map fits the screen without scrolling sideways.
- All 12 unit pages load their floor plan without console errors, and link
  back to the map with the unit selected.
- The 404 page and its `noindex`.
- axe-core (WCAG 2.0-2.2 A/AA and best practices) reports no violations on
  the home page in four states, a unit page and the 404 page. One-off
  entrance animations finish before axe runs; otherwise it measures the
  contrast of text that is still fading in.

**Idempotency** (`scripts/test-idempotency.sh`): reruns the seed and floor
plan import, then checks nothing was created, replaced or reassigned and the
counts are still 12 units, 7 amenities and 6 plans.

Screenshots in `screenshots/` are regenerated with `npm run screenshots`.

## Do the tests catch regressions?

On 17 December 2026 the rent filter was deliberately broken (`<=` changed to
`<`) and the theme rebuilt. The browser suite failed on the one affected
case, a 2-bedroom on floor 2 at exactly the $2,500 limit, and passed again
once the change was reverted.

## Fresh install verification

On 17 December 2026 the setup was run from scratch to confirm the
instructions are complete:

1. Downloaded WordPress 7.2 with no themes or plugins into a temporary
   folder and created an empty database (`aspen_fresh_test`).
2. Installed WordPress with WP-CLI, then ran
   `scripts/setup.sh /path/to/that/folder`. It installed Composer and npm
   dependencies, built the theme, installed ACF, created 12 units and
   imported and assigned 6 floor plans.
3. Served the site with PHP's built-in server and ran every suite against
   it:

| Suite | Result |
| --- | --- |
| API | 15 passed, 0 failed |
| Unit pages | 12 passed, 0 failed |
| Idempotency | 5 passed, 0 failed |
| Browser | 18 passed, 0 failed |

The temporary site and database were then deleted.

## Production verification

On 17 December 2026, after the first deploy to GitHub Pages:

| Check | Result |
| --- | --- |
| Home, two unit pages, `api/units.json` | HTTP 200 over HTTPS |
| Unknown path | HTTP 404 with the site's 404 page |
| `http://` request | 301 redirect to `https://` |
| Robots tag | `noindex, nofollow` on every page |
| Leftover local URLs | none |
| Unit pages (`test-unit-pages.py`) | 12 passed, 0 failed |
| Browser suite | 18 passed, 0 failed |

## Not covered

- Screen reader and speech recognition behaviour (see
  [accessibility-performance.md](accessibility-performance.md)).
- Browsers other than Chrome.
- The WordPress admin screens for editing units.
- The `rest_no_route` and ACF-missing (503) API errors.
- PHP unit tests. The view-model validation is exercised through the pages
  and was checked manually with deliberately broken unit data, not by an
  automated test.
