# Case study: Aspen Ridge Living

**Interactive apartment explorer built on WordPress**

[Live demo](https://aweksha.github.io/aspen-ridge-living/) ·
[Source code](https://github.com/Aweksha/aspen-ridge-living)

Aspen Ridge Living is a fictional 12-unit apartment community in Denver. I
built its leasing site to practise the kind of work property-technology
teams do: structured inventory in a CMS, an API over it, and an interactive
floor map that turns that data into something a renter can explore.

![Floor map with a unit selected](../screenshots/explorer-desktop.png)

## The problem

A renter wants to answer "which homes fit me, and where are they in the
building?" A list answers the first half; a floor plan answers the second.
The site needed both to stay in sync with one source of inventory data, work
on a phone, and work without a mouse.

## What I built

- **Content model.** A WordPress plugin registers an apartment post type, an
  amenities taxonomy and eight custom fields in code, so the data model is
  versioned and reviewed like the rest of the project.
- **REST API.** A small, explicit endpoint (`/wp-json/aspen/v1/units`) with
  validated filters for floor, bedrooms, availability and rent.
- **Interactive SVG floor map.** Built in vanilla JavaScript from the API
  data. Filters, the map, result cards and a details panel update together.
- **Unit pages** rendered with Timber and Twig, with data validated against
  the field rules so missing values show "Not listed" instead of a wrong
  number.
- **Original floor plans** generated from a Python script, mirrored so each
  unit's entry faces the corridor shown on the map.

## Decisions worth explaining

- **Load once, filter in the browser.** With 12 units, one request and
  client-side filtering made every interaction instant. The API keeps its
  server-side filters for other clients, and the tests compare the two.
- **Keyboard access as a design constraint.** The map is one tab stop;
  arrow keys move by position in the building and skip units that don't
  match the filters. Focus and selection look different.
- **Honest data presentation.** The property is fictional, so the site says
  so, accepts no applications, and outputs no real-estate structured data
  that could make it look like a real listing in search.
- **Static hosting for the demo.** GitHub Pages cannot run WordPress, so a
  script exports the rendered site and an API snapshot. Because the explorer
  already filtered in the browser, it needed no changes to work statically.

## Results

Measured on the WordPress site with Lighthouse (median of three runs) and
axe-core:

| | Mobile | Desktop |
| --- | --- | --- |
| Performance | 100 | 100 |
| Accessibility | 100 | 100 |
| SEO | 100 | 100 |
| Largest contentful paint (home) | 0.75 s | 0.25 s |

- No axe-core violations (WCAG 2.2 A/AA rules) across seven page states.
- 18 browser tests, including keyboard navigation and every filter
  combination checked against the API; they pass on both the WordPress
  site and the static demo.
- Floor plan images reduced by 73% by serving WebP.

On the live GitHub Pages demo, Performance, Accessibility and Best
practices are also 100. Its SEO score is 66 by design: the fictional
property is excluded from search engines, which Lighthouse counts against
the score.

Automated checks are not the whole story: screen reader testing is still
to do.

## What testing caught

Verification found real bugs that looked fine on screen: the "View on floor
map" link returned a 404 because `?unit=` collides with a WordPress query
variable; the map's minimum width silently widened the whole mobile page;
and screen reader names for map units didn't contain their visible text.
Each is documented with its fix in the repository.

## Tools

WordPress 7.2, PHP 8.3, Timber/Twig, Advanced Custom Fields, vanilla
JavaScript (esbuild), SCSS, Node test runner with headless Chrome,
axe-core, Lighthouse, GitHub Pages.

I built the later phases with an AI coding assistant. I directed the scope,
made the decisions above, and had every change verified before committing;
[the review record](ai-assisted-review.md) lists what verification caught.
