<?php
/**
 * Image delivery.
 */

defined('ABSPATH') || exit;

/**
 * Generate WebP sub-sizes for uploaded PNG and JPEG images. The original
 * file is kept. WordPress ignores the mapping when the server's image
 * editor cannot write WebP.
 */
add_filter('image_editor_output_format', function (array $formats): array {
    $formats['image/png'] = 'image/webp';
    $formats['image/jpeg'] = 'image/webp';

    return $formats;
});
