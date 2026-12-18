<?php
/**
 * Presentation helpers for the front page.
 */

defined('ABSPATH') || exit;

/**
 * In-home features from the amenity taxonomy, with how many homes have each.
 *
 * @return array<int, array{name: string, count: int, label: string}>
 */
function aspen_home_features(int $unit_count): array
{
    if (!taxonomy_exists('amenity')) {
        return [];
    }

    $terms = get_terms([
        'taxonomy' => 'amenity',
        'hide_empty' => true,
    ]);

    if (is_wp_error($terms)) {
        return [];
    }

    $features = array_map(static function (WP_Term $term) use ($unit_count): array {
        $count = (int) $term->count;

        return [
            'name' => $term->name,
            'count' => $count,
            'label' => $unit_count > 0 && $count >= $unit_count
                ? 'Every home'
                : sprintf('%d %s', $count, $count === 1 ? 'home' : 'homes'),
        ];
    }, $terms);

    usort($features, static fn(array $a, array $b): int =>
        [$b['count'], $a['name']] <=> [$a['count'], $b['name']]);

    return $features;
}

/**
 * Inventory summary for the hero: counts, rent range, a Floor 1 preview
 * and a featured home. Every figure comes from the unit data; nothing
 * is typed into the template by hand.
 *
 * @return array{
 *     total: int, available: int, floors: int,
 *     min_rent: ?string, max_rent: ?string,
 *     preview: array<int, array{number: string, status: string, x: int, y: int, w: int, h: int, featured: bool}>,
 *     preview_label: string,
 *     featured: ?array
 * }
 */
function aspen_home_inventory(): array
{
    // Same grid as src/js/floor-map.js: x01-x03 north of the corridor,
    // x04-x06 south of it.
    $positions = [
        [30, 30, 230, 160], [270, 30, 260, 160], [540, 30, 230, 160],
        [30, 290, 230, 160], [270, 290, 240, 160], [520, 290, 250, 160],
    ];

    $ids = post_type_exists('unit') ? get_posts([
        'post_type' => 'unit',
        'post_status' => 'publish',
        'posts_per_page' => -1,
        'meta_key' => 'unit_number',
        'orderby' => 'meta_value_num',
        'order' => 'ASC',
        'fields' => 'ids',
        'no_found_rows' => true,
    ]) : [];

    $units = [];

    foreach ($ids as $id) {
        $id = (int) $id;
        $number = aspen_unit_number($id);
        $status = (string) aspen_unit_field('availability', $id);

        if (!$number || !isset(ASPEN_UNIT_STATUSES[$status])) {
            continue;
        }

        $units[] = [
            'id' => $id,
            'number' => $number,
            'floor' => aspen_unit_int(aspen_unit_field('floor_number', $id), 1, 2),
            'bedrooms' => aspen_unit_int(aspen_unit_field('bedrooms', $id), 0, 3),
            'bathrooms' => aspen_unit_bathrooms(aspen_unit_field('bathrooms', $id)),
            'square_feet' => aspen_unit_int(aspen_unit_field('square_footage', $id), 300, 3000),
            'rent' => aspen_unit_int(aspen_unit_field('monthly_rent', $id), 1, PHP_INT_MAX),
            'status' => $status,
        ];
    }

    $rents = array_filter(array_column($units, 'rent'));
    $money = static fn(int $value): string => '$' . number_format($value);

    $floor_one = array_values(array_filter($units, static fn(array $u): bool => $u['floor'] === 1));

    $featured = null;
    foreach ($floor_one as $unit) {
        if ($unit['status'] === 'available' && $unit['rent'] && $unit['bedrooms'] !== null) {
            $featured = $unit;
            break;
        }
    }

    $preview = [];
    $tally = array_fill_keys(array_keys(ASPEN_UNIT_STATUSES), 0);

    foreach ($floor_one as $unit) {
        $index = (int) $unit['number'] % 100 - 1;

        if (!isset($positions[$index])) {
            continue;
        }

        [$x, $y, $w, $h] = $positions[$index];
        $tally[$unit['status']]++;

        $preview[] = [
            'number' => $unit['number'],
            'status' => $unit['status'],
            'x' => $x, 'y' => $y, 'w' => $w, 'h' => $h,
            'featured' => $featured && $featured['id'] === $unit['id'],
        ];
    }

    $preview_label = sprintf(
        'Floor 1 preview: %d available, %d reserved, %d occupied.',
        $tally['available'],
        $tally['reserved'],
        $tally['occupied']
    );

    if ($featured) {
        $bathrooms = $featured['bathrooms'] === null
            ? null
            : rtrim(rtrim(number_format($featured['bathrooms'], 1), '0'), '.');

        $featured = [
            'number' => $featured['number'],
            'beds' => $featured['bedrooms'] === 0
                ? 'Studio'
                : $featured['bedrooms'] . ' bed',
            'baths' => $bathrooms ? $bathrooms . ' bath' : null,
            'square_feet' => $featured['square_feet']
                ? number_format($featured['square_feet']) . ' sq ft'
                : null,
            'rent' => $money($featured['rent']),
            'map_url' => add_query_arg('apartment', $featured['number'], home_url('/')) . '#apartments',
        ];
    }

    return [
        'total' => count($units),
        'available' => count(array_filter($units, static fn(array $u): bool => $u['status'] === 'available')),
        'floors' => count(array_unique(array_filter(array_column($units, 'floor')))),
        'min_rent' => $rents ? $money(min($rents)) : null,
        'max_rent' => $rents ? $money(max($rents)) : null,
        'preview' => $preview,
        'preview_label' => $preview_label,
        'featured' => $featured,
    ];
}
