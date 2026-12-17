<?php
/**
 * Plugin Name: Aspen Ridge Core
 * Description: Apartment inventory management and property functionality.
 * Version: 1.0.0
 * Author: Aweksha Ghimire
 * Requires PHP: 8.3
 * Text Domain: aspen-ridge-core
 */

defined('ABSPATH') || exit;

require_once __DIR__ . '/includes/post-types.php';
require_once __DIR__ . '/includes/taxonomies.php';
require_once __DIR__ . '/includes/custom-fields.php';
require_once __DIR__ . '/includes/rest-api.php';

function aspen_core_activate(): void
{
    aspen_register_unit_post_type();
    aspen_register_amenity_taxonomy();
    flush_rewrite_rules();
}

register_activation_hook(__FILE__, 'aspen_core_activate');
register_deactivation_hook(__FILE__, 'flush_rewrite_rules');
