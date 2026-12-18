<?php
/**
 * Remove front-end output this theme does not use.
 *
 * The theme renders no block content, emoji fallbacks or feeds, so these
 * only add requests and inline CSS to every page. They also point at
 * endpoints that do not exist in the static export (scripts/export-static.mjs).
 */

defined('ABSPATH') || exit;

add_action('init', function (): void {
    // Emoji detection script and styles.
    remove_action('wp_head', 'print_emoji_detection_script', 7);
    remove_action('wp_print_styles', 'print_emoji_styles');
    remove_action('wp_enqueue_scripts', 'wp_enqueue_emoji_styles');

    // Discovery links: feeds, RSD/XML-RPC, REST API, oEmbed, shortlink, version.
    remove_action('wp_head', 'feed_links', 2);
    remove_action('wp_head', 'feed_links_extra', 3);
    remove_action('wp_head', 'rsd_link');
    remove_action('wp_head', 'rest_output_link_wp_head', 10);
    remove_action('wp_head', 'wp_oembed_add_discovery_links', 4);
    remove_action('wp_head', 'wp_oembed_add_discovery_links', 10);
    remove_action('wp_head', 'wp_oembed_add_host_js');
    remove_action('wp_head', 'wp_shortlink_wp_head', 10);
    remove_action('wp_head', 'wp_generator');
});

// Block editor styles: no block content is rendered on the front end.
// Unhook before core runs at priority 10, then dequeue what was enqueued.
add_action('wp_enqueue_scripts', function (): void {
    remove_action('wp_enqueue_scripts', 'wp_enqueue_global_styles');
    remove_action('wp_footer', 'wp_enqueue_global_styles', 1);
}, 5);

add_action('wp_enqueue_scripts', function (): void {
    wp_dequeue_style('wp-block-library');
    wp_dequeue_style('wp-block-library-theme');
    wp_dequeue_style('classic-theme-styles');
    wp_dequeue_style('global-styles');
}, 100);
