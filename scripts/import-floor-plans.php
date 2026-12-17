<?php

/**
 * Import the illustrative floor plans and assign them to apartment units.
 *
 * Usage: wp eval-file /path/to/scripts/import-floor-plans.php
 *
 * Safe to rerun: unchanged images are reused, and a regenerated image
 * replaces its previous attachment. Plans are chosen by bedroom count and
 * by the unit's side of the central corridor in the explorer map
 * (theme/src/js/floor-map.js): positions x01-x03 sit north of the
 * corridor, so their entry faces south; x04-x06 sit south of it.
 */

defined('ABSPATH') || exit;

if (!defined('WP_CLI') || !WP_CLI) {
    exit;
}

if (!post_type_exists('unit') || !function_exists('update_field')) {
    WP_CLI::error('Activate Aspen Ridge Core and ACF first.');
}

require_once ABSPATH . 'wp-admin/includes/file.php';
require_once ABSPATH . 'wp-admin/includes/media.php';
require_once ABSPATH . 'wp-admin/includes/image.php';

const ASPEN_PLAN_DIR = __DIR__ . '/floor-plans';

const ASPEN_PLAN_LAYOUTS = [
    0 => 'studio',
    1 => 'one-bedroom',
    2 => 'two-bedroom',
    3 => 'three-bedroom',
];

function aspen_plan_key(int $number, int $bedrooms): ?string
{
    $layout = ASPEN_PLAN_LAYOUTS[$bedrooms] ?? null;
    $position = $number % 100;

    if (!$layout || $position < 1 || $position > 6) {
        return null;
    }

    return $layout . ($position <= 3 ? '-corridor-south' : '-corridor-north');
}

/**
 * Title and description from the source SVG, used for media metadata.
 */
function aspen_plan_meta(string $key): array
{
    $svg = ASPEN_PLAN_DIR . "/svg/{$key}.svg";
    $xml = is_readable($svg) ? simplexml_load_file($svg) : false;

    if (!$xml) {
        WP_CLI::error("Missing or invalid source plan: svg/{$key}.svg");
    }

    $title = trim((string) $xml->title);
    $desc = trim((string) $xml->desc);

    if ($title === '' || $desc === '') {
        WP_CLI::error("svg/{$key}.svg needs a <title> and <desc>.");
    }

    return [
        'title' => $title,
        'alt' => $desc,
        'caption' => "{$title}. Illustrative only; not drawn to scale.",
    ];
}

function aspen_find_plan(string $key): ?int
{
    $ids = get_posts([
        'post_type' => 'attachment',
        'post_status' => 'inherit',
        'meta_key' => '_aspen_floor_plan_key',
        'meta_value' => $key,
        'posts_per_page' => 1,
        'fields' => 'ids',
    ]);

    return $ids ? (int) $ids[0] : null;
}

/**
 * Return the attachment ID for a plan, importing it when needed.
 *
 * @return array{0: int, 1: ?int} [attachment ID, replaced attachment ID]
 */
function aspen_import_plan(string $key, array &$stats): array
{
    $png = ASPEN_PLAN_DIR . "/png/{$key}.png";

    if (!is_readable($png)) {
        WP_CLI::error("Missing rendered plan: png/{$key}.png. Run render.sh first.");
    }

    $hash = sha1_file($png);
    $meta = aspen_plan_meta($key);
    $existing = aspen_find_plan($key);

    if ($existing && get_post_meta($existing, '_aspen_floor_plan_hash', true) === $hash) {
        update_post_meta($existing, '_wp_attachment_image_alt', $meta['alt']);
        wp_update_post([
            'ID' => $existing,
            'post_title' => $meta['title'],
            'post_excerpt' => $meta['caption'],
        ]);

        WP_CLI::log("SKIPPED: {$key} is already imported (#{$existing}).");
        $stats['skipped']++;

        return [$existing, null];
    }

    $tmp = wp_tempnam("{$key}.png");
    copy($png, $tmp);

    $id = media_handle_sideload(
        ['name' => "aspen-floor-plan-{$key}.png", 'tmp_name' => $tmp],
        0,
        $meta['title'],
        ['post_excerpt' => $meta['caption']]
    );

    if (is_wp_error($id)) {
        @unlink($tmp);
        WP_CLI::error("Could not import {$key}: " . $id->get_error_message());
    }

    update_post_meta($id, '_wp_attachment_image_alt', $meta['alt']);
    update_post_meta($id, '_aspen_floor_plan_key', $key);
    update_post_meta($id, '_aspen_floor_plan_hash', $hash);

    WP_CLI::log(($existing ? 'REPLACED' : 'IMPORTED') . ": {$key} as #{$id}.");
    $stats[$existing ? 'replaced' : 'imported']++;

    return [(int) $id, $existing];
}

$stats = ['imported' => 0, 'replaced' => 0, 'skipped' => 0, 'assigned' => 0, 'unchanged' => 0];
$plans = [];
$replaced = [];

$unit_ids = get_posts([
    'post_type' => 'unit',
    'post_status' => 'any',
    'posts_per_page' => -1,
    'fields' => 'ids',
]);

foreach ($unit_ids as $unit_id) {
    $number = (string) get_field('unit_number', $unit_id);
    $bedrooms = get_field('bedrooms', $unit_id);

    $key = preg_match('/^[0-9]{3}$/', $number) && is_numeric($bedrooms)
        ? aspen_plan_key((int) $number, (int) $bedrooms)
        : null;

    if (!$key) {
        WP_CLI::warning("Unit #{$unit_id} has no matching plan; skipped.");
        continue;
    }

    if (!isset($plans[$key])) {
        [$plans[$key], $old] = aspen_import_plan($key, $stats);

        if ($old) {
            $replaced[] = $old;
        }
    }

    if ((int) get_field('floor_plan_image', $unit_id, false) === $plans[$key]) {
        $stats['unchanged']++;
        continue;
    }

    update_field('field_aspen_floor_plan_image', $plans[$key], $unit_id);

    if ((int) get_field('floor_plan_image', $unit_id, false) !== $plans[$key]) {
        WP_CLI::error("Failed to assign {$key} to Unit {$number}.");
    }

    WP_CLI::log("ASSIGNED: Unit {$number} -> {$key}");
    $stats['assigned']++;
}

foreach ($replaced as $old_id) {
    wp_delete_attachment($old_id, true);
    WP_CLI::log("DELETED: replaced attachment #{$old_id}.");
}

WP_CLI::success(sprintf(
    'Floor plans complete. Imported: %d. Replaced: %d. Skipped: %d. Assigned: %d. Unchanged: %d.',
    $stats['imported'],
    $stats['replaced'],
    $stats['skipped'],
    $stats['assigned'],
    $stats['unchanged']
));
