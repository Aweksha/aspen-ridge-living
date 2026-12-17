<?php

/**
 * Seed fictional apartment inventory.
 *
 * Usage: wp eval-file /path/to/scripts/seed-units.php
 */

defined('ABSPATH') || exit;

if (!defined('WP_CLI') || !WP_CLI) {
    exit;
}

if (
    !post_type_exists('unit') ||
    !taxonomy_exists('amenity') ||
    !function_exists('update_field') ||
    !acf_get_fields('group_aspen_unit_details')
) {
    WP_CLI::error('Activate Aspen Ridge Core and ACF first.');
}

$units = [
    [101, 1, 1, 720, 1650, 'available'],
    [102, 2, 2, 1050, 2250, 'available'],
    [103, 0, 1, 520, 1350, 'occupied'],
    [104, 1, 1, 780, 1750, 'reserved'],
    [105, 2, 2, 1120, 2400, 'available'],
    [106, 3, 2, 1380, 2950, 'occupied'],
    [201, 1, 1, 740, 1750, 'available'],
    [202, 2, 2, 1080, 2350, 'reserved'],
    [203, 0, 1, 550, 1450, 'available'],
    [204, 1, 1, 810, 1850, 'occupied'],
    [205, 2, 2, 1150, 2500, 'available'],
    [206, 3, 2, 1420, 3100, 'available'],
];

$amenities = [
    'In-unit Laundry',
    'Private Balcony',
    'Mountain View',
    'Walk-in Closet',
    'Modern Kitchen',
    'Pet Friendly',
    'Covered Parking',
];

$term_ids = [];

foreach ($amenities as $amenity) {
    $term = term_exists($amenity, 'amenity');

    if (!$term) {
        $term = wp_insert_term($amenity, 'amenity');
    }

    if (is_wp_error($term)) {
        WP_CLI::error($term->get_error_message());
    }

    $term_ids[$amenity] = (int) $term['term_id'];
}

$created = 0;
$skipped = 0;

foreach ($units as $unit) {
    [$number, $beds, $baths, $sqft, $rent, $status] = $unit;

    $floor = intdiv($number, 100);

    $existing = get_posts([
        'post_type' => 'unit',
        'post_status' => 'any',
        'meta_key' => 'unit_number',
        'meta_value' => (string) $number,
        'posts_per_page' => 1,
        'fields' => 'ids',
    ]);

    if ($existing) {
        WP_CLI::log("SKIPPED: Unit {$number} already exists.");
        $skipped++;
        continue;
    }

    $layout = $beds === 0
        ? 'Studio'
        : "{$beds}-bedroom";

    $description = sprintf(
        'Discover this thoughtfully designed %s apartment on floor %d, featuring %d square feet of comfortable living space.',
        $layout,
        $floor,
        $sqft
    );

    $post_id = wp_insert_post([
        'post_type' => 'unit',
        'post_title' => "Unit {$number}",
        'post_name' => "unit-{$number}",
        'post_content' => $description,
        'post_excerpt' => $description,
        'post_status' => 'draft',
    ], true);

    if (is_wp_error($post_id)) {
        WP_CLI::error($post_id->get_error_message());
    }

    $fields = [
        'unit_number' => (string) $number,
        'floor_number' => (string) $floor,
        'bedrooms' => $beds,
        'bathrooms' => $baths,
        'square_footage' => $sqft,
        'monthly_rent' => $rent,
        'availability' => $status,
    ];

    foreach ($fields as $name => $value) {
        update_field(
            "field_aspen_{$name}",
            $value,
            $post_id
        );

        $saved = get_field($name, $post_id, false);

        if ((string) $saved !== (string) $value) {
            wp_delete_post($post_id, true);
            WP_CLI::error("Failed to save {$name} for Unit {$number}.");
        }
    }

    $assigned = [
        'In-unit Laundry',
        'Modern Kitchen',
        'Pet Friendly',
    ];

    if ($beds >= 1) {
        $assigned[] = 'Private Balcony';
    }

    if ($beds >= 2) {
        $assigned[] = 'Walk-in Closet';
        $assigned[] = 'Covered Parking';
    }

    if ($floor === 2) {
        $assigned[] = 'Mountain View';
    }

    $ids = array_map(
        fn($name) => $term_ids[$name],
        $assigned
    );

    $result = wp_set_object_terms(
        $post_id,
        $ids,
        'amenity'
    );

    if (is_wp_error($result)) {
        wp_delete_post($post_id, true);
        WP_CLI::error($result->get_error_message());
    }

    $published = wp_update_post([
        'ID' => $post_id,
        'post_status' => 'publish',
    ], true);

    if (is_wp_error($published)) {
        wp_delete_post($post_id, true);
        WP_CLI::error($published->get_error_message());
    }

    WP_CLI::log("CREATED: Unit {$number} - {$status}");
    $created++;
}

WP_CLI::success(
    "Inventory seeding complete. Created: {$created}. Skipped: {$skipped}."
);
