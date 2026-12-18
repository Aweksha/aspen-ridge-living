#!/usr/bin/env python3
"""
Check every apartment page against the REST API data.

For each unit from /wp-json/aspen/v1/units this verifies the page loads,
shows the same rent, floor, status, specs and amenities as the API, links
back to the floor map, has correct previous/next links, and shows either
the expected floor plan (with alt text, srcset and caption) or the
"coming soon" placeholder when no plan is assigned.

Usage: python3 scripts/test-unit-pages.py [base-url] [units-json-url]

Pass units-json-url to test a static export, whose API is a JSON snapshot.
"""

import html
import json
import re
import sys
import urllib.request

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://aspen-ridge-living.local').rstrip('/')
UNITS_URL = sys.argv[2] if len(sys.argv) > 2 else f'{BASE}/wp-json/aspen/v1/units'
LAYOUTS = {0: 'studio', 1: 'one-bedroom', 2: 'two-bedroom', 3: 'three-bedroom'}


def fetch(url):
    with urllib.request.urlopen(url, timeout=10) as response:
        return response.status, response.read().decode()


def plan_key(unit):
    position = int(unit['unit_number']) % 100
    side = 'south' if position <= 3 else 'north'
    return f"{LAYOUTS[unit['bedrooms']]}-corridor-{side}", side


def check(unit, previous, following):
    status, page = fetch(unit['permalink'])
    main = page[page.index('<main'):page.index('</main>')]
    text = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', main)))
    errors = []

    if status != 200 or 'single-unit' not in page:
        errors.append(f'HTTP {status} or wrong template')

    beds = 'Studio' if unit['bedrooms'] == 0 else str(unit['bedrooms'])
    expected = [
        f"Unit {unit['unit_number']}",
        f"Floor {unit['floor']}",
        f"${unit['monthly_rent']:,} / month",
        unit['availability'].capitalize(),
        f'Bedrooms {beds}',
        f"Bathrooms {unit['bathrooms']:g}",
        f"Square feet {unit['square_footage']:,}",
        'Applications are not accepted',
        *unit['amenities'],
    ]
    errors += [f'missing "{item}"' for item in expected if item not in text]

    map_link = re.search(r'href="([^"]*[?&]apartment=' + unit['unit_number'] + r'#apartments)"', main)
    if not map_link:
        errors.append('missing floor map link')
    elif fetch(html.unescape(map_link.group(1)))[0] != 200:
        errors.append('floor map link does not load')

    if previous and f"Previous {previous['title']}" not in text:
        errors.append('wrong previous link')
    if not previous and 'Previous' in text:
        errors.append('unexpected previous link')
    if following and f"Next {following['title']}" not in text:
        errors.append('wrong next link')
    if not following and 'Next' in text:
        errors.append('unexpected next link')

    image = re.search(r'<img[^>]*unit-floor-plan-image[^>]*>', main)

    if unit['floor_plan_image']:
        key, side = plan_key(unit)
        tag = image.group(0) if image else ''
        alt = re.search(r'alt="([^"]*)"', tag)
        alt = html.unescape(alt.group(1)) if alt else ''

        if f'aspen-floor-plan-{key}' not in tag:
            errors.append(f'expected plan {key}')
        if f'aspen-floor-plan-{key}' not in unit['floor_plan_image']:
            errors.append(f'API plan is not {key}')
        if 'srcset=' not in tag:
            errors.append('plan has no srcset')
        if not alt.startswith('Illustrative floor plan') or side not in alt:
            errors.append('plan alt text missing or wrong orientation')
        if 'not drawn to scale' not in text or 'Open full-size plan' not in text:
            errors.append('plan caption or full-size link missing')
    elif image or 'is coming soon' not in text:
        errors.append('expected floor plan placeholder')

    return errors


def main():
    _, body = fetch(UNITS_URL)
    units = json.loads(body)['units']
    failures = 0

    for index, unit in enumerate(units):
        previous = units[index - 1] if index > 0 else None
        following = units[index + 1] if index + 1 < len(units) else None
        errors = check(unit, previous, following)
        failures += bool(errors)
        print(f"{'FAIL' if errors else 'PASS'}  Unit {unit['unit_number']}"
              + (f"  {'; '.join(errors)}" if errors else ''))

    print(f'\n{len(units) - failures} passed, {failures} failed')
    return 1 if failures else 0


if __name__ == '__main__':
    sys.exit(main())
