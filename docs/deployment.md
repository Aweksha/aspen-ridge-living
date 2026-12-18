# Deployment

The public demo is a **static export** of the WordPress site, hosted for
free on GitHub Pages:

**https://aweksha.github.io/aspen-ridge-living/**

GitHub Pages serves files only; it cannot run PHP or MySQL. WordPress stays
the authoring backend on a local machine, and a script captures what it
renders. Nothing about the explorer changes: it already loads the whole
inventory in one request and filters in the browser, so it works the same
from a JSON file as from the live API.

```text
Local WordPress (Local by WP Engine)
  └─ scripts/export-static.mjs
       ├─ renders /, all unit pages and the 404 page
       ├─ saves GET /wp-json/aspen/v1/units as api/units.json
       ├─ copies the theme CSS, JS, favicon and floor plan images
       ├─ rewrites every URL to the GitHub Pages address
       └─ checks that every internal link resolves
  └─ scripts/deploy-pages.sh
       └─ commits the export to the gh-pages branch and pushes it
GitHub Pages
  └─ serves gh-pages over HTTPS
```

## What the static demo does and does not include

| Works the same | Differs from WordPress |
| --- | --- |
| Floor map, filters, selection, keyboard navigation | Data is a snapshot from the last deploy |
| Unit pages, floor plans, previous/next links | No server-side filtering: `/wp-json/` does not exist, only `api/units.json` (same shape as the list endpoint) |
| `?apartment=` deep links (handled in the browser) | No WordPress admin, search or archives |
| 404 page (GitHub Pages serves `404.html`) | Response headers (caching) are GitHub's, not configurable |

The REST API with its validation, and the editing workflow, run only in the
WordPress install. The repository documents and tests both.

## Indexing

The demo is kept out of search results: WordPress's **Settings → Reading →
Discourage search engines** is on, so every page carries
`noindex, nofollow`. The export refuses to run if a page is missing that
tag. The site is still reachable from the portfolio and the repository.

## Deploying an update

From the repository root, with the Local site running:

```bash
scripts/deploy-pages.sh
```

The script exports to `dist/site/`, copies it into a temporary worktree of
the `gh-pages` branch, commits it as "Deploy static export of
`<source commit>`" and pushes. The `main` branch and your working tree are
not changed. The commit is labelled `-dirty` if there were uncommitted
changes, so commit first for a traceable deploy.

GitHub Pages usually updates within a minute. To check the deployment:

```bash
B=https://aweksha.github.io/aspen-ridge-living
python3 scripts/test-unit-pages.py $B $B/api/units.json
BASE_URL=$B API_URL=$B/api/units.json npm run test:browser
```

With `API_URL` set, the tests read the snapshot and apply the API's filter
rules themselves (see [testing.md](testing.md)).

## Previewing before deploying

```bash
node scripts/export-static.mjs --base http://127.0.0.1:8090/aspen-ridge-living/ --out dist/preview
node scripts/serve-static.mjs dist/preview 8090 /aspen-ridge-living/
```

`serve-static.mjs` mimics GitHub Pages: the site lives under
`/aspen-ridge-living/`, folders serve their `index.html`, and unknown paths
get `404.html` with status 404.

## One-time GitHub setup

Already done for this repository:

1. The repository is public (required for free GitHub Pages).
2. Pushing the first `gh-pages` branch enabled Pages. In **Settings →
   Pages**, the source is "Deploy from a branch", branch `gh-pages`, folder
   `/ (root)`, with **Enforce HTTPS** on.

## Running the full WordPress site elsewhere

To host the real WordPress backend instead, use any host with PHP 8.3,
MySQL 8 and SSH access with WP-CLI, then run `scripts/setup.sh` there (see
the README). Before going live on such a host: keep `WP_DEBUG_DISPLAY` off,
use HTTPS, set long cache lifetimes for `wp-content/themes/*/assets/` and
`wp-content/uploads/`, and decide the Reading setting for indexing.
