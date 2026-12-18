<?php

defined('ABSPATH') || exit;

require_once __DIR__ . '/vendor/autoload.php';
require_once __DIR__ . '/inc/unit-view.php';
require_once __DIR__ . '/inc/home-view.php';
require_once __DIR__ . '/inc/seo.php';
require_once __DIR__ . '/inc/media.php';
require_once __DIR__ . '/inc/cleanup.php';

\Timber\Timber::init();
\Timber\Timber::$dirname = ['views'];

function aspen_theme_setup(): void
{
    add_theme_support('title-tag');
    add_theme_support('post-thumbnails');
    add_theme_support('html5', [
        'search-form',
        'comment-form',
        'comment-list',
        'gallery',
        'caption',
        'style',
        'script'
    ]);

    register_nav_menus([
        'primary' => 'Primary Navigation',
        'footer' => 'Footer Navigation'
    ]);
}

add_action('after_setup_theme', 'aspen_theme_setup');

function aspen_enqueue_assets(): void
{
    $css_path = get_theme_file_path('/assets/css/main.css');

    wp_enqueue_style(
        'aspen-theme',
        get_theme_file_uri('/assets/css/main.css'),
        [],
        file_exists($css_path)
            ? (string) filemtime($css_path)
            : '1.0.0'
    );
}

add_action('wp_enqueue_scripts', 'aspen_enqueue_assets');

function aspen_enqueue_explorer(): void
{
    if (!is_front_page()) {
        return;
    }

    $path = get_theme_file_path('/assets/js/main.js');

    if (!file_exists($path)) {
        return;
    }

    wp_enqueue_script_module(
        'aspen-explorer',
        get_theme_file_uri('/assets/js/main.js'),
        [],
        (string) filemtime($path)
    );
}

add_action('wp_enqueue_scripts', 'aspen_enqueue_explorer');

function aspen_enqueue_navigation(): void
{
    $path = get_theme_file_path('/assets/js/navigation.js');

    if (!file_exists($path)) {
        return;
    }

    wp_enqueue_script_module(
        'aspen-navigation',
        get_theme_file_uri('/assets/js/navigation.js'),
        [],
        (string) filemtime($path)
    );
}

add_action('wp_enqueue_scripts', 'aspen_enqueue_navigation');

/**
 * Theme favicon, unless a Site Icon has been set in the Customizer.
 */
function aspen_favicon(): void
{
    if (has_site_icon()) {
        return;
    }

    printf(
        '<link rel="icon" href="%s" type="image/svg+xml">' . "\n",
        esc_url(get_theme_file_uri('/assets/images/favicon.svg'))
    );
}

add_action('wp_head', 'aspen_favicon');

/**
 * Mark the page as scripted before first paint, so styles that depend on
 * JavaScript (the collapsed mobile menu) apply without a layout shift.
 */
function aspen_js_class(): void
{
    echo "<script>document.documentElement.classList.add('js');</script>\n";
}

add_action('wp_head', 'aspen_js_class', 0);

/**
 * Values shared by every template.
 */
add_filter('timber/context', function (array $context): array {
    $context['project'] = [
        'repository' => 'https://github.com/Aweksha/aspen-ridge-living',
    ];

    return $context;
});
