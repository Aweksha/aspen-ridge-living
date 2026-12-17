<?php
/**
 * Presentation helpers for apartment unit pages.
 *
 * Every ACF value is validated against the ranges defined in the
 * Aspen Ridge Core plugin. Missing or invalid values become null so
 * templates can show a fallback instead of a misleading "0".
 */

defined('ABSPATH') || exit;

const ASPEN_UNIT_STATUSES = [
    'available' => 'Available',
    'reserved' => 'Reserved',
    'occupied' => 'Occupied',
];

function aspen_unit_field(string $name, int $post_id): mixed
{
    return function_exists('get_field')
        ? get_field($name, $post_id)
        : null;
}

function aspen_unit_int(mixed $value, int $min, int $max): ?int
{
    if ($value === null || $value === '' || is_bool($value)) {
        return null;
    }

    $int = filter_var($value, FILTER_VALIDATE_INT, [
        'options' => ['min_range' => $min, 'max_range' => $max],
    ]);

    return $int === false ? null : $int;
}

function aspen_unit_bathrooms(mixed $value): ?float
{
    if ($value === null || $value === '' || is_bool($value)) {
        return null;
    }

    $float = filter_var($value, FILTER_VALIDATE_FLOAT);

    if ($float === false || $float < 1 || $float > 3) {
        return null;
    }

    // Bathrooms are stored in half steps (1, 1.5, 2 ...).
    return fmod($float * 2, 1.0) === 0.0 ? $float : null;
}

function aspen_unit_number(int $post_id): ?string
{
    $number = (string) aspen_unit_field('unit_number', $post_id);

    return preg_match('/^[0-9]{3}$/', $number) ? $number : null;
}

/**
 * Responsive floor plan image, caption and full-size link, or null when
 * no valid image is assigned.
 *
 * @return array{html: string, caption: string, full_url: string}|null
 */
function aspen_unit_floor_plan(int $post_id, string $title): ?array
{
    $image_id = aspen_unit_int(
        aspen_unit_field('floor_plan_image', $post_id),
        1,
        PHP_INT_MAX
    );

    if (!$image_id || !wp_attachment_is_image($image_id)) {
        return null;
    }

    $alt = trim((string) get_post_meta(
        $image_id,
        '_wp_attachment_image_alt',
        true
    ));

    $html = wp_get_attachment_image($image_id, 'large', false, [
        'alt' => $alt !== '' ? $alt : "Illustrative floor plan for {$title}",
        'class' => 'unit-floor-plan-image',
        // The plan is the main image of a unit page (its LCP element).
        'loading' => 'eager',
        'fetchpriority' => 'high',
        'sizes' => '(max-width: 1024px) 100vw, 60vw',
    ]);

    if ($html === '') {
        return null;
    }

    $caption = trim((string) wp_get_attachment_caption($image_id));

    return [
        'html' => $html,
        'caption' => $caption !== ''
            ? $caption
            : 'Illustrative floor plan. Not drawn to scale.',
        'full_url' => (string) wp_get_attachment_image_url($image_id, 'full'),
    ];
}

/**
 * Previous and next published units, ordered by unit number.
 *
 * @return array{previous: ?array, next: ?array}
 */
function aspen_unit_neighbors(int $post_id): array
{
    $ids = get_posts([
        'post_type' => 'unit',
        'post_status' => 'publish',
        'posts_per_page' => -1,
        'meta_key' => 'unit_number',
        'orderby' => 'meta_value_num',
        'order' => 'ASC',
        'fields' => 'ids',
        'no_found_rows' => true,
    ]);

    $index = array_search($post_id, array_map('intval', $ids), true);

    $link = static function (?int $id): ?array {
        if (!$id) {
            return null;
        }

        return [
            'title' => get_the_title($id),
            'url' => get_permalink($id),
        ];
    };

    if ($index === false) {
        return ['previous' => null, 'next' => null];
    }

    return [
        'previous' => $link(isset($ids[$index - 1]) ? (int) $ids[$index - 1] : null),
        'next' => $link(isset($ids[$index + 1]) ? (int) $ids[$index + 1] : null),
    ];
}

/**
 * Build the template data for a single apartment unit.
 */
function aspen_unit_view(int $post_id): array
{
    $number = aspen_unit_number($post_id);
    $title = $number ? "Unit {$number}" : get_the_title($post_id);

    $floor = aspen_unit_int(aspen_unit_field('floor_number', $post_id), 1, 2);
    $bedrooms = aspen_unit_int(aspen_unit_field('bedrooms', $post_id), 0, 3);
    $bathrooms = aspen_unit_bathrooms(aspen_unit_field('bathrooms', $post_id));
    $square_feet = aspen_unit_int(aspen_unit_field('square_footage', $post_id), 300, 3000);
    $rent = aspen_unit_int(aspen_unit_field('monthly_rent', $post_id), 1, PHP_INT_MAX);

    $availability = (string) aspen_unit_field('availability', $post_id);
    $status = isset(ASPEN_UNIT_STATUSES[$availability])
        ? ['value' => $availability, 'label' => ASPEN_UNIT_STATUSES[$availability]]
        : null;

    $terms = wp_get_post_terms($post_id, 'amenity', ['fields' => 'names']);

    $not_listed = 'Not listed';

    return [
        'title' => $title,
        'number' => $number,
        'floor' => $floor,
        'status' => $status,
        'rent' => $rent ? '$' . number_format($rent) . ' / month' : null,
        'specs' => [
            [
                'label' => 'Bedrooms',
                'value' => match (true) {
                    $bedrooms === null => $not_listed,
                    $bedrooms === 0 => 'Studio',
                    default => (string) $bedrooms,
                },
            ],
            [
                'label' => 'Bathrooms',
                'value' => $bathrooms === null
                    ? $not_listed
                    : rtrim(rtrim(number_format($bathrooms, 1), '0'), '.'),
            ],
            [
                'label' => 'Square feet',
                'value' => $square_feet === null
                    ? $not_listed
                    : number_format($square_feet),
            ],
        ],
        'amenities' => is_wp_error($terms) ? [] : $terms,
        'floor_plan' => aspen_unit_floor_plan($post_id, $title),
        'map_url' => $number
            ? add_query_arg('apartment', $number, home_url('/')) . '#apartments'
            : home_url('/#apartments'),
        'neighbors' => aspen_unit_neighbors($post_id),
    ];
}
