# REST API

Namespace `aspen/v1`, under the site's REST root (normally `/wp-json/`).
Both endpoints are public and read-only, and return published units only.

## List units

```
GET /wp-json/aspen/v1/units
```

Optional query parameters, combined with AND:

| Parameter | Type | Allowed values | Filters on |
| --- | --- | --- | --- |
| `floor` | integer | `1`, `2` | `floor_number` equals |
| `bedrooms` | integer | `0` to `3` (`0` is a studio) | `bedrooms` equals |
| `availability` | string | `available`, `reserved`, `occupied` | `availability` equals |
| `max_rent` | integer | `0` or more | `monthly_rent` at most this value |

Units are ordered by unit number.

```
GET /wp-json/aspen/v1/units?floor=1&bedrooms=2
```

```json
{
  "count": 2,
  "units": [ { "unit_number": "102", "...": "..." },
             { "unit_number": "105", "...": "..." } ]
}
```

## Get one unit

```
GET /wp-json/aspen/v1/units/{number}
```

`{number}` is the three-digit unit number, for example `101`. Other formats
do not match the route and return WordPress's `rest_no_route` 404.

## Unit object

Example: `GET /wp-json/aspen/v1/units/101` (long URLs shortened)

```json
{
  "id": 11,
  "title": "Unit 101",
  "unit_number": "101",
  "floor": 1,
  "bedrooms": 1,
  "bathrooms": 1,
  "square_footage": 720,
  "monthly_rent": 1650,
  "availability": "available",
  "amenities": ["In-unit Laundry", "Modern Kitchen", "Pet Friendly", "Private Balcony"],
  "floor_plan_image": "https://example.test/wp-content/uploads/.../aspen-floor-plan-one-bedroom-corridor-south-1024x768.webp",
  "floor_plan_srcset": "https://example.test/...-1024x768.webp 1024w, https://example.test/...-300x225.webp 300w, ...",
  "floor_plan_alt": "Illustrative floor plan of a typical 1-bedroom, 1-bath apartment: ...",
  "permalink": "https://example.test/apartments/unit-101/"
}
```

| Field | Type | Notes |
| --- | --- | --- |
| `id` | integer | WordPress post ID |
| `title` | string | Post title |
| `unit_number` | string | Three digits; first digit is the floor |
| `floor` | integer | `1` or `2` |
| `bedrooms` | integer | `0` for a studio |
| `bathrooms` | number | Half steps, for example `1.5` |
| `square_footage` | integer | |
| `monthly_rent` | integer | US dollars |
| `availability` | string | `available`, `reserved` or `occupied` |
| `amenities` | string[] | Amenity term names |
| `floor_plan_image` | string or null | Large image size URL |
| `floor_plan_srcset` | string or null | All sizes, for an `<img srcset>` |
| `floor_plan_alt` | string or null | The image's alt text |
| `permalink` | string | URL of the unit page |

Numeric fields are cast from ACF values; a missing value comes back as `0`
or an empty string. The unit pages validate values separately and show "Not
listed" instead.

## Errors

Errors use the standard WordPress REST error shape.

| Status | Code | When |
| --- | --- | --- |
| 400 | `rest_invalid_param` | A filter is outside its allowed values, for example `floor=3`, `availability=vacant` or `max_rent=-1` |
| 404 | `aspen_unit_not_found` | No published unit has that number |
| 404 | `rest_no_route` | `{number}` is not three digits |
| 503 | `aspen_acf_missing` | ACF is not active, so fields cannot be read |

```json
{
  "code": "rest_invalid_param",
  "message": "Invalid parameter(s): floor",
  "data": {
    "status": 400,
    "params": { "floor": "floor is not one of 1 and 2." }
  }
}
```

The API is covered by `scripts/test-api.sh` (15 checks, including the three
400 cases and `aspen_unit_not_found`; `rest_no_route` and 503 are not
tested). See [testing.md](testing.md).
