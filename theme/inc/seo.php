<?php
/**
 * Metadata, social previews and indexing rules.
 *
 * Aspen Ridge Living is fictional, so descriptions say so plainly and no
 * real-estate structured data (schema.org Apartment, Offer ...) is output:
 * search engines should not treat these pages as real listings.
 */

defined('ABSPATH') || exit;

const ASPEN_FICTIONAL_NOTE = 'Aspen Ridge Living is a fictional Denver community built as a WordPress portfolio project.';

/**
 * Give the front page a descriptive title instead of the bare site name.
 */
add_filter('document_title_parts', function (array $parts): array {
    if (is_front_page() && empty($parts['tagline'])) {
        $parts['tagline'] = 'Interactive apartment explorer, Denver';
    }

    return $parts;
});

function aspen_meta_description(): string
{
    if (is_front_page()) {
        $count = post_type_exists('unit')
            ? (int) wp_count_posts('unit')->publish
            : 0;

        return sprintf(
            'Explore %d sample apartment homes on an interactive floor map, with live filters for size, availability and rent. %s',
            $count,
            ASPEN_FICTIONAL_NOTE
        );
    }

    if (is_singular('unit')) {
        $unit = aspen_unit_view(get_queried_object_id());
        $specs = array_column($unit['specs'], 'value', 'label');

        $layout = match ($specs['Bedrooms'] ?? 'Not listed') {
            'Not listed' => 'apartment',
            'Studio' => 'studio apartment',
            default => $specs['Bedrooms'] . '-bedroom apartment',
        };

        $details = array_filter([
            $unit['floor'] ? "on floor {$unit['floor']}" : null,
            ($specs['Square feet'] ?? 'Not listed') !== 'Not listed'
                ? $specs['Square feet'] . ' sq ft'
                : null,
            $unit['rent'],
        ]);

        return sprintf(
            '%s: sample %s%s. %s',
            $unit['title'],
            $layout,
            $details ? ', ' . implode(', ', $details) : '',
            ASPEN_FICTIONAL_NOTE
        );
    }

    if (is_singular()) {
        $excerpt = wp_strip_all_tags(get_the_excerpt(get_queried_object_id()));

        if ($excerpt !== '') {
            return $excerpt;
        }
    }

    return ASPEN_FICTIONAL_NOTE;
}

/**
 * Floor plan used as the social preview image for unit pages.
 *
 * @return array{url: string, width: int, height: int, alt: string}|null
 */
function aspen_social_image(): ?array
{
    if (!is_singular('unit') || !function_exists('get_field')) {
        return null;
    }

    $image_id = (int) get_field('floor_plan_image', get_queried_object_id(), false);
    $image = $image_id ? wp_get_attachment_image_src($image_id, 'large') : false;

    if (!$image) {
        return null;
    }

    return [
        'url' => $image[0],
        'width' => (int) $image[1],
        'height' => (int) $image[2],
        'alt' => (string) get_post_meta($image_id, '_wp_attachment_image_alt', true),
    ];
}

function aspen_head_metadata(): void
{
    $description = aspen_meta_description();
    // wp_get_canonical_url() describes the current post, so it is only
    // meaningful on singular views.
    $url = match (true) {
        is_front_page() => home_url('/'),
        is_singular() => (string) wp_get_canonical_url(),
        default => '',
    };
    $image = aspen_social_image();

    $tags = [
        ['name', 'description', $description],
        ['property', 'og:site_name', get_bloginfo('name')],
        ['property', 'og:type', is_singular('unit') ? 'article' : 'website'],
        ['property', 'og:title', wp_get_document_title()],
        ['property', 'og:description', $description],
        ['property', 'og:url', $url ?: ''],
        ['name', 'twitter:card', $image ? 'summary_large_image' : 'summary'],
    ];

    if ($image) {
        array_push(
            $tags,
            ['property', 'og:image', $image['url']],
            ['property', 'og:image:width', (string) $image['width']],
            ['property', 'og:image:height', (string) $image['height']],
            ['property', 'og:image:alt', $image['alt']]
        );
    }

    foreach ($tags as [$attribute, $key, $value]) {
        if ($value === '') {
            continue;
        }

        printf(
            '<meta %s="%s" content="%s">' . "\n",
            $attribute,
            esc_attr($key),
            esc_attr($value)
        );
    }

    // WordPress only prints a canonical link on singular views.
    if (is_front_page() && !is_singular()) {
        printf('<link rel="canonical" href="%s">' . "\n", esc_url(home_url('/')));
    }
}

add_action('wp_head', 'aspen_head_metadata', 1);

/**
 * Keep thin, generic listing pages out of search results.
 */
add_filter('wp_robots', function (array $robots): array {
    if (is_post_type_archive('unit') || is_tax('amenity') || is_search() || is_404()) {
        $robots['noindex'] = true;
        $robots['follow'] = true;
        unset($robots['max-image-preview']);
    }

    return $robots;
});

/**
 * Sitemap: no author index (it reveals usernames) and no amenity archives.
 */
add_filter('wp_sitemaps_add_provider', function ($provider, string $name) {
    return $name === 'users' ? false : $provider;
}, 10, 2);

add_filter('wp_sitemaps_taxonomies', function (array $taxonomies): array {
    unset($taxonomies['amenity']);

    return $taxonomies;
});
