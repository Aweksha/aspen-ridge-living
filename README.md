# Aspen Ridge Living

A portfolio project: an interactive apartment site for a fictional
residential community in Denver, Colorado, built as a custom WordPress theme
and plugin.

Visitors filter twelve apartments by size, availability and rent, explore
them on an SVG floor map of the building, and open a page for each home with
its floor plan.

**Live demo: https://aweksha.github.io/aspen-ridge-living/**

The demo is a static export of the WordPress site, hosted on GitHub Pages
(see [docs/deployment.md](docs/deployment.md)). WordPress, its REST API and
the editing workflow run in a local install set up with `scripts/setup.sh`.

> Aspen Ridge Living does not exist. Prices and availability are sample data,
> and the site does not accept applications, tours or enquiries.

![Home page](screenshots/home-desktop.png)

| Floor map with a unit selected | Unit page |
| --- | --- |
| ![Explorer](screenshots/explorer-desktop.png) | ![Unit page](screenshots/unit-page-desktop.png) |

| Mobile | Mobile map | Empty filter state |
| --- | --- | --- |
| ![Mobile home](screenshots/home-mobile.png) | ![Mobile explorer](screenshots/explorer-mobile.png) | ![Empty state](screenshots/explorer-empty-state.png) |

## Features

- **Interactive floor map.** An SVG plan of each floor, drawn from REST API
  data. Units show their status in text as well as colour, and can be
  explored with a mouse, touch or the keyboard (arrow keys, Home, End,
  Enter). On phones the whole floor fits the screen.
- **Live filters.** Bedrooms, availability and maximum rent update the map,
  the result cards and a screen reader status message together. Units
  outside the filters say so on the map. Empty results suggest the other
  floor or a reset. Filters are kept for the browser tab when you visit a
  unit and come back.
- **Data-driven hero.** The headline area shows the real inventory: counts,
  rent range, a Floor 1 preview and a featured available home, read from
  the same unit data as the map.
- **Floating header.** A sticky pill that condenses after scrolling, marks
  the section in view and keeps "Explore apartments" in reach; a drawer on
  phones.
- **Restrained motion.** Floor toggle glide, details crossfade, a single
  selection pulse, staged dimming of filtered units and a one-time hero
  reveal, all 260–420 ms (the reveal ~0.9 s) and off under reduced
  motion.
- **Unit pages.** Each apartment has its own page with validated data,
  amenities, an original floor plan and previous/next navigation. Missing
  or invalid data shows "Not listed" instead of a wrong value.
- **Original floor plans.** Six schematic plans (studio to 3-bedroom),
  generated from code and oriented so each entry faces the corridor on the
  map.
- **Content model.** A `unit` post type, an `amenity` taxonomy and eight ACF
  fields registered in code, with a classic editor screen for inventory.
- **Validated REST API.** `/wp-json/aspen/v1/units` with filters and
  parameter validation. See [docs/api.md](docs/api.md).
- **Accessibility, SEO and performance work** measured and recorded in
  [docs/accessibility-performance.md](docs/accessibility-performance.md).

## Technology

| Area | Tools |
| --- | --- |
| CMS | WordPress 7.2, PHP 8.3, MySQL 8.0 |
| Theme | Timber 2.6 with Twig 3, SCSS (Sass 2.1), vanilla JavaScript modules bundled with esbuild 0.28 |
| Content | Advanced Custom Fields 6.8 (free), custom post type and taxonomy |
| Tooling | Composer 2, Node 22 and npm, WP-CLI 2.12, Local by WP Engine |
| Testing | Bash and Python HTTP tests, Node test runner with headless Chrome, axe-core 4.14, Lighthouse 13 |

## Project structure

```text
plugin/                     Aspen Ridge Core: data model and REST API
  includes/post-types.php   unit post type
  includes/taxonomies.php   amenity taxonomy
  includes/custom-fields.php  ACF field group, registered in code
  includes/rest-api.php     aspen/v1 routes
theme/                      Aspen Ridge Living theme
  front-page.php, single-unit.php, 404.php, index.php   controllers
  inc/                      view models, SEO metadata, image settings
  views/                    Twig templates and partials
  src/scss, src/js          sources; compiled to assets/
scripts/                    setup, seeding, floor plans, brand motif, export and test scripts
tests/browser/              browser, keyboard and accessibility tests
docs/                       architecture, API, testing, audit results
screenshots/                images used in this README
```

How the pieces fit together is described in
[docs/architecture.md](docs/architecture.md).

## Setup

You need a WordPress 7.2 site with PHP 8.3, plus Composer, Node 22, npm and
WP-CLI. [Local](https://localwp.com/) provides all of these except Node.

1. Create a WordPress site (in Local: **Add Local site**, PHP 8.3, nginx,
   MySQL 8.0).
2. Clone this repository anywhere on the same machine:

   ```bash
   git clone https://github.com/Aweksha/aspen-ridge-living.git
   ```

3. Open a shell with PHP, Composer and WP-CLI on its `PATH`. In Local,
   right-click the site and choose **Open site shell**.
4. Run the setup script with the path to the WordPress root:

   ```bash
   cd aspen-ridge-living
   scripts/setup.sh "$HOME/Local Sites/aspen-ridge-living/app/public"
   ```

The script installs dependencies, builds the theme, links the theme and
plugin into `wp-content`, installs and activates ACF, activates the theme,
sets `/%postname%/` permalinks, seeds the 12 units and imports the floor
plans. It refuses to overwrite an existing theme or plugin folder, and can be
run again safely.

The home page should then show the explorer at `/#apartments`, and each unit
has a page at `/apartments/unit-101/` and so on.

### Development

```bash
cd theme
npm run build    # compile SCSS and bundle JavaScript into assets/
npm run watch    # recompile SCSS on change
```

Compiled files in `theme/assets/` are committed so the theme works without a
build step. Rebuild and commit them with any change to `theme/src/`.

To change the floor plans, edit `scripts/floor-plans/generate.py`, then:

```bash
python3 scripts/floor-plans/generate.py   # write SVGs
scripts/floor-plans/render.sh             # render PNGs with Chrome
wp eval-file scripts/import-floor-plans.php   # replace changed images
```

## Testing

Install the test tooling once from the repository root with `npm install`,
then, with the site running:

```bash
npm test                    # API, unit page and browser tests
scripts/test-idempotency.sh /path/to/wordpress   # needs WP-CLI
```

Tests default to `http://aspen-ridge-living.local`. Set `BASE_URL` (browser
tests) or pass the URL as an argument (API and page scripts) to test another
site. What each suite covers, and how a fresh install was verified, is in
[docs/testing.md](docs/testing.md).

## Documentation

- [Architecture](docs/architecture.md): data model, request flow, design
  decisions
- [REST API](docs/api.md): endpoints, parameters, response schema, errors
- [Testing](docs/testing.md): test suites and verification results
- [Accessibility, SEO and performance](docs/accessibility-performance.md):
  audit method and measured results
- [Design tokens](docs/design-tokens.md): palette, status colours, type,
  motion and the contour motif
- [Deployment](docs/deployment.md): static export to GitHub Pages and how
  to update it
- [AI-assisted review](docs/ai-assisted-review.md): defects found during
  AI-assisted development and how each was fixed
- [Case study](docs/case-study.md): a short write-up for the portfolio

## Known limitations

- The live demo is a static snapshot: its data changes only when it is
  redeployed, and it has no server-side API filtering, admin or search.
  The full WordPress site runs locally.
- The demo is deliberately excluded from search engines (`noindex`).
- No testing yet with real screen readers or speech recognition software.
- Fonts named in the design (Playfair Display, Inter) are not loaded; the
  site uses Georgia and Arial.
- The building layout is fixed at two floors of six units; the map positions
  live in `theme/src/js/floor-map.js`.
- The `/apartments/` archive and amenity archives use the generic template.
  They are excluded from search indexing.
- Inventory is edited in WordPress; there is no import from a property
  management system.

## License

The theme's `composer.json` and `package.json` declare the MIT license. The
repository does not yet include a `LICENSE` file. Aspen Ridge Living, its
floor plans and illustrations are original work created for this project.
