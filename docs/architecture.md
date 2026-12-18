# Architecture

Aspen Ridge Living is split into a plugin that owns the data and a theme
that owns the presentation. The theme reads data through ACF and the
plugin's REST API, so the inventory survives a theme change.

```text
WordPress + MySQL
  unit posts, ACF metadata, amenity terms, floor plan images
        |
        |  plugin/  (Aspen Ridge Core)
        |    registers the model and the aspen/v1 REST API
        v
  +--------------------------+         +-----------------------------+
  | PHP controllers + Twig   |         | GET /wp-json/aspen/v1/units |
  | front-page, single-unit  |         | validated filters, JSON     |
  +------------+-------------+         +--------------+--------------+
               | HTML                                 | JSON
               v                                      v
        page structure, unit pages      explorer JavaScript: filters,
        SEO metadata, amenities         SVG floor map, details, cards
```

## Data model (plugin)

`unit` custom post type (`plugin/includes/post-types.php`)

- Public, archive at `/apartments/`, single pages at `/apartments/unit-101/`.
- Uses the classic editor: the record is structured fields, not free-form
  content.

`amenity` taxonomy (`plugin/includes/taxonomies.php`)

- Non-hierarchical, attached to `unit`. Seven terms are seeded, from
  "In-unit Laundry" to "Mountain View".

ACF field group "Apartment Details" (`plugin/includes/custom-fields.php`)

The field group is registered in PHP with `acf_add_local_field_group()`, so
it is versioned with the code and needs no database export.

| Field | Name | Type | Rules |
| --- | --- | --- | --- |
| Unit Number | `unit_number` | text | required, max 10 characters |
| Floor | `floor_number` | select | `1` or `2` |
| Bedrooms | `bedrooms` | number | 0-3; 0 means studio |
| Bathrooms | `bathrooms` | number | 1-3 in steps of 0.5 |
| Square Footage | `square_footage` | number | 300-3000 |
| Monthly Rent | `monthly_rent` | number | 0 or more |
| Availability | `availability` | select | `available`, `reserved`, `occupied` |
| Floor Plan Image | `floor_plan_image` | image (ID) | JPG, PNG or WebP |

## REST API (plugin)

`plugin/includes/rest-api.php` registers `GET /aspen/v1/units` and
`GET /aspen/v1/units/{number}`. WordPress validates the parameters from the
route's schema (enums, minimums) before the callback runs, so invalid input
returns 400 without custom checks. Every unit goes through one serializer,
`aspen_serialize_unit()`, so the list and single endpoints always agree.
Full reference: [api.md](api.md).

A custom namespace was used instead of extending `wp/v2/unit` so the public
contract is small and explicit: flat fields, unit numbers as identifiers,
and no WordPress internals in the response.

## Theme

### Controllers and view models

| File | Purpose |
| --- | --- |
| `front-page.php` | Hero copy, inventory summary and amenity data for `front-page.twig` |
| `single-unit.php` | Builds the unit view model and renders `single-unit.twig` |
| `404.php`, `index.php` | Not-found page and generic fallback |
| `inc/unit-view.php` | Reads ACF fields and validates them against the field rules. Missing or invalid values become `null`, and templates show "Not listed". Also builds the floor plan markup and previous/next links. |
| `inc/home-view.php` | Amenity list with how many homes have each feature, and the hero's inventory summary: counts, rent range, a Floor 1 preview and a featured available home, all read from validated unit fields |
| `inc/seo.php` | Titles, meta descriptions, Open Graph, canonical and robots rules |
| `inc/media.php` | WebP sub-sizes for uploaded images |
| `inc/cleanup.php` | Removes unused WordPress output: emoji scripts, block editor styles, feed and API discovery links |

Controllers stay thin: they assemble a context array and hand it to Twig.
Templates contain no queries.

### Explorer JavaScript

Sources in `theme/src/js/` are bundled by esbuild into
`theme/assets/js/main.js` (home page only) and `navigation.js` (all pages),
both loaded as ES modules.

| Module | Responsibility |
| --- | --- |
| `api.js` | Fetches `/units` once and checks the response shape |
| `filters.js` | Pure filtering by floor, bedrooms, availability and rent |
| `floor-map.js` | Draws the SVG units, roving tabindex and arrow-key movement. Remembers the last render, so units whose filter state changed transition from their old look; draws the one-off selection pulse. |
| `format.js` | Currency, bedroom and status labels, URL checks |
| `main.js` | State (loading, ready, error), rendering of map, details and cards, announcements, `?apartment=` deep links, details crossfade, filters remembered for the tab (`sessionStorage`) unless they would hide a linked unit |
| `navigation.js` | Floating header: mobile drawer, condensed pill after scrolling, `aria-current` and the indicator dot for the section in view |

The explorer loads the full inventory once and filters in the browser, so
switching floors and filters needs no further requests. With 12 units this
is simpler and faster than a request per change; the API's server-side
filters remain available for other clients and are what the browser tests
compare against.

### Styles

SCSS in `theme/src/scss/` is organised as abstracts (variables), base,
components, layout and pages, and compiled to one compressed
`assets/css/main.css`. Colours, status colours, radii, shadows and motion
timings are tokens in `abstracts/_variables.scss`, documented in
[design-tokens.md](design-tokens.md). The contour-line background motif is
generated by `scripts/brand/contours.py`. The stylesheet URL carries the file's modification
time as its version, so browsers fetch the new file after a rebuild.

## Floor plans

`scripts/floor-plans/generate.py` draws each layout once, with the windows
at the top and the corridor entry at the bottom, and mirrors it for units on
the other side of the corridor. `render.sh` rasterizes the SVGs with headless
Chrome, because the ACF field accepts raster images only.
`scripts/import-floor-plans.php` imports them into the media library, takes
the alt text from each SVG's `<desc>`, and assigns them by bedroom count and
map position. It records a hash of each image, so a rerun skips unchanged
plans and replaces regenerated ones.

## Static demo

The public demo on GitHub Pages is produced by
`scripts/export-static.mjs`, which renders the WordPress pages, saves the
API list response as `api/units.json` and points the explorer at it. See
[deployment.md](deployment.md).

## Design decisions

- **Plugin and theme separation.** Content survives a theme switch, and the
  REST API is usable without the theme.
- **Fields in code, not the database.** The ACF group is reviewed and
  deployed like any other code.
- **Unit numbers as identifiers.** Seeding, the API, the map positions and
  the floor plan orientation all key off the three-digit unit number.
- **`?apartment=` for deep links.** `?unit=` cannot be used: registering the
  `unit` post type makes `unit` a WordPress query variable, and
  `/?unit=205` returns 404.
- **No real-estate structured data.** schema.org `Apartment` or `Offer`
  markup would present a fictional property as a real listing.
- **Committed build output.** `theme/assets/` is in Git so the theme can be
  installed without Node. The setup script rebuilds it anyway.
- **Idempotent scripts.** Seeding and plan import look up existing records
  before creating anything, so setup can be rerun on a live site.
