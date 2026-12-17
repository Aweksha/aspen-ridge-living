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
