# Accessibility, SEO and performance

Results recorded on 17 December 2026 against the local development site
(`http://aspen-ridge-living.local`, Local 10.2.0, nginx, PHP 8.3, WordPress
7.2). They describe this environment only. Re-measure after deployment:
HTTPS, caching headers and server speed all change the numbers.

The target is WCAG 2.2 level AA. Passing automated checks does not prove
conformance, so the manual checks and the gaps are listed as well.

## Lighthouse

Lighthouse 13.9.0, headless Chrome 159. Three runs per page and mode;
the table shows the median.

| Page | Mode | Performance | Accessibility | Best practices | SEO | FCP | LCP | TBT | CLS |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Home | Mobile | 100 | 100 | 78 | 100 | 0.75 s | 0.75 s | 0 ms | 0 |
| Home | Desktop | 100 | 100 | 78 | 100 | 0.25 s | 0.25 s | 0 ms | 0 |
| Unit 205 | Mobile | 100 | 100 | 78 | 100 | 0.75 s | 1.13 s | 0 ms | 0 |
| Unit 205 | Desktop | 100 | 100 | 78 | 100 | 0.22 s | 0.26 s | 0 ms | 0 |

Before this phase the same pages scored SEO 92 (no meta description) and
Accessibility 100 with one failed audit (label in name). The first run of
the home page on mobile reported Performance 75 with 1.4 s of blocking time;
it did not repeat in seven later runs and was a cold start, which is why
medians are recorded.

The unit page's mobile LCP was 0.98 s before its floor plan was changed
from lazy to eager loading and 1.13 s after. That difference is within the
run-to-run variation seen on this machine; the change is there because the
lazy-loaded LCP image failed Lighthouse's LCP discovery audit, which it
now passes.

Audits still below 0.9 and why:

- **Best practices 78: `is-on-https`, `redirects-http`.** The local site
  runs over HTTP. Fixed by HTTPS at deployment, not by code.
- **`cache-insight`.** Static files are served without long cache
  lifetimes. This is nginx configuration in the hosting environment.
- **`render-blocking-insight`.** The single stylesheet (about 150 ms under
  mobile throttling) blocks first paint. Inlining critical CSS would remove
  it, but is not worth the extra build complexity at these timings.
- **`network-dependency-tree-insight`.** Lists the remaining chain: the
  page, then the stylesheet and the 0.6 KB navigation script, one level
  deep. Informational.

### Live demo (GitHub Pages)

Measured on 17 December 2026 against
`https://aweksha.github.io/aspen-ridge-living/`, the static export served
over HTTPS. Median of three runs.

| Page | Mode | Performance | Accessibility | Best practices | SEO | LCP | TBT | CLS |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Home | Mobile | 100 | 100 | 100 | 66 | 0.93 s | 0 ms | 0 |
| Home | Desktop | 100 | 100 | 100 | 66 | 0.25 s | 0 ms | 0 |
| Unit 205 | Mobile | 100 | 100 | 100 | 66 | 0.91 s | 0 ms | 0 |
| Unit 205 | Desktop | 100 | 100 | 100 | 66 | 0.31 s | 0 ms | 0 |

- **Best practices 100**: HTTPS and the HTTP redirect are provided by GitHub
  Pages, which resolved the local `is-on-https` findings.
- **SEO 66 is intentional.** The demo is `noindex`, and Lighthouse's
  `is-crawlable` audit fails any page that asks not to be indexed. Every
  other SEO audit passes.
- The first deploy measured a layout shift of 0.044 on mobile: the menu
  rendered open, then collapsed when `navigation.js` loaded over the real
  network (locally the script arrived before first paint). A class set by
  a one-line script in `<head>` now applies the collapsed menu before
  first paint, and mobile CLS is 0 in all six runs after the fix.
- `cache-insight` remains: GitHub Pages sets a 10-minute cache lifetime,
  which cannot be configured.

### After the UI pass (local static preview)

The UI pass (floating header, hero inventory cards, contour motif, motion)
was measured on 17 December 2026 against the static export served locally
by `scripts/serve-static.mjs`, before redeploying. Median of three runs.
The live table above predates this pass and should be re-measured after
the next deploy.

| Page | Mode | Performance | Accessibility | Best practices | SEO | LCP | TBT | CLS |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Home | Mobile | 100 | 100 | 100 | 66 | 0.90 s | 0 ms | 0 |
| Home | Desktop | 100 | 100 | 100 | 66 | 0.36 s | 0 ms | 0 |
| Unit 205 | Mobile | 100 | 100 | 100 | 66 | 1.13 s | 0 ms | 0 |
| Unit 205 | Desktop | 100 | 100 | 100 | 66 | 0.30 s | 0 ms | 0 |

The first measurement of this pass scored 83 on mobile (median TBT
670 ms). The hero's `clip-path` reveal repainted the whole hero, including
its full-cover contour SVG background, on every frame of the animation.
Removing either one fixed it, which isolated the cause. The illustration now
has its own compositing layer (`will-change: clip-path`), so the reveal
repaints only the illustration and TBT is 0 in all three runs.

## Automated accessibility checks (axe-core)

axe-core 4.14.1 with the `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`,
`wcag22aa` and `best-practice` rules, run in a real browser in each state the
explorer can be in:

| Page state | Violations |
| --- | --- |
| Home page, inventory loaded | 0 |
| Home page, a unit selected | 0 |
| Home page, filters match nothing on the floor | 0 |
| Home page, inventory request failed | 0 |
| Home page at 390 px with the menu open | 0 |
| Unit page (Unit 205) | 0 |
| 404 page | 0 |

axe reports colour contrast as "needs review" for text drawn inside the SVG
map and over the hero gradient, because it cannot compute those
backgrounds. Those pairs were calculated by hand (below).

## Manual checks

| Requirement | What was done | How it was checked |
| --- | --- | --- |
| Keyboard access to the map (2.1.1) | The map is one tab stop. Arrow keys move between matching units by grid position, skipping units filtered out; Home and End jump to the first and last; Enter or Space selects. | Key presses in headless Chrome, now automated in `tests/browser/explorer.test.mjs`: Tab, arrows, Home, End, Enter, and arrows next to filtered units. |
| Focus visible (2.4.7) | Every control has a 3 px outline. Map units get a separate dashed ring so focus never looks like selection. | Screenshot of a focused unit next to a selected one. |
| Label in name (2.5.3) | Map unit names contain their visible text as one run ("Unit 101 Available 1 bed, $1,650 per month"; filtered units add "Outside filters"). On phones the later lines are hidden, and what stays visible ("101 Available") is still a prefix of the name. "View details" links keep their visible text and add hidden text: "View details for Unit 101". | axe `label-content-name-mismatch`. |
| Status not by colour alone (1.4.1) | Map units, cards and badges show the status as text as well as colour. | Visual review. |
| Contrast (1.4.3, 1.4.11) | Corridor label, hero eyebrow, select borders and amenity icons darkened to pass. | Ratios calculated from the CSS colours, below. |
| Status messages (4.1.3) | The match count is a `role="status"` region. Selecting a unit announces one short sentence through a separate live region; the details panel itself is no longer live, so a selection is not read out in full. Load errors use `role="alert"`. | Live region contents checked after each action. |
| Focus not moved unexpectedly (3.2.1) | A failed first load does not move focus. Focus returns to "Try again" only when a retry fails. | Error state tested with the API blocked, then retried by keyboard. |
| Reflow (1.4.10) | No horizontal scrolling at 390 px, including the floor map: on phones it fits the screen, with larger unit numbers and status, while bedrooms are left to the details panel and list. | `scrollWidth` of the page and of the map region at 390 px, automated in `tests/browser/explorer.test.mjs`. |
| Reduced motion (2.3.3) | The hero entrance, floor toggle glide, panel crossfade, selection pulse, tile dimming and smooth scrolling are all switched off under `prefers-reduced-motion`. Motion otherwise runs 260–420 ms, ease-out, and is interruptible. | Emulated `prefers-reduced-motion: reduce` in Chrome: `document.getAnimations()` is empty after load, after selecting a unit and after filtering, on desktop and at 390 px. |
| Focus not obscured (2.4.11) | The floating header overlaps content, so `scroll-padding-top` keeps anchor targets and focused elements below it. | Tabbed through 60 stops at 1440 px and 390 px, checking each focused element against the header's box: none hidden. |
| Why a unit is dimmed (3.3.2, 1.3.1) | Units outside the filters are drawn dashed with "Outside filters" written on them, and the name says so too. | Screenshots, and the label check above. |

### Contrast ratios

| Pair | Ratio | Needed |
| --- | --- | --- |
| Map text on available / reserved / occupied units | 8.16 / 8.14 / 8.38 | 4.5 |
| Corridor label `#5a6057` on `#e5e4dc` | 5.07 | 4.5 |
| Muted text `#62685F` on ivory / white / amenities background | 5.26 / 5.73 / 4.75 | 4.5 |
| Hero text on the lightest corner of the gradient, under a contour line | 5.16 | 4.5 |
| Hero facts (ivory at 92%) at that same corner | 4.67 | 4.5 |
| Featured amenity text on pine with contour lines | 6.71 | 4.5 |
| "Outside filters" and other text on a filtered unit (`#5D635A` on `#EFEEE8`) | 5.32 | 4.5 |
| Muted text on the empty state's white background with contour lines | 4.96 | 4.5 |
| Ochre icon text colour `#8A6A3C` on ivory | 4.58 | 3.0 |
| Status badges (available / reserved / occupied) | 7.40 / 5.81 / 7.56 | 4.5 |
| Select border `#7d8679` on white | 3.78 | 3.0 |
| Map unit border on building fill | 4.31 | 3.0 |

Units filtered out of the map are no longer faded with opacity. They keep
full-contrast text on a quiet dashed tile, so the reason they are dimmed
stays readable.

The contour lines are 1 px strokes at 8–10% opacity. The ratios above take
the worst case, text directly over a line. axe marks text over background
images as "needs review", so these pairs were calculated by hand.

### Not yet tested

- No testing with real screen readers (VoiceOver, NVDA, JAWS) or with
  speech recognition software. The announcements and labels above should
  be confirmed with VoiceOver on macOS and iOS before claiming conformance.
- No testing with Windows High Contrast / forced colours.
- Zoom to 200% and text spacing overrides (1.4.4, 1.4.12) were not
  measured.

## SEO

- Every page has a meta description and Open Graph tags. Unit pages use
  their floor plan as the preview image, with its alt text.
- The front page has a descriptive title and a canonical URL. WordPress
  adds canonicals on single pages.
- `noindex, follow` on the generic unit archive, amenity archives, search
  results and 404 pages.
- The sitemap leaves out the author list (it exposes usernames) and the
  amenity archives.
- **No structured data on purpose.** schema.org `Apartment` or `Offer`
  markup would ask search engines to treat a fictional property as a real
  listing. Descriptions state that the property is fictional.
- The site currently allows indexing (Settings → Reading). Whether the live
  demo should be indexed is a decision for deployment.

## Performance

- Explorer JavaScript is bundled and minified with esbuild into one 8.8 KB
  module (plus a 0.6 KB navigation script). This removed a chain of
  module requests, and imported modules no longer load without a version
  string, which could have served stale code after an update.
- Uploaded PNG and JPEG images get WebP sub-sizes. Floor plans at 1024 px
  went from 95 KB (PNG) to 25 KB (WebP). Originals are kept.
- The floor plan preview in the explorer uses `srcset`, so phones download
  a smaller image.
- The hero illustration and icons are inline SVG: no image requests.
- Caching headers for static files are set by the web server, not the
  theme. Configure them during deployment.
