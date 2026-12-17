<?php

defined('ABSPATH') || exit;

/**
 * Register public apartment inventory endpoints.
 */
function aspen_register_rest_routes(): void
{
    register_rest_route('aspen/v1', '/units', [
        'methods' => WP_REST_Server::READABLE,
        'callback' => 'aspen_rest_get_units',
        'permission_callback' => '__return_true',
        'args' => [
            'floor' => [
                'type' => 'integer',
                'enum' => [1, 2],
            ],
            'bedrooms' => [
                'type' => 'integer',
                'minimum' => 0,
                'maximum' => 3,
            ],
            'availability' => [
                'type' => 'string',
                'enum' => [
                    'available',
                    'reserved',
                    'occupied',
                ],
            ],
            'max_rent' => [
                'type' => 'integer',
                'minimum' => 0,
            ],
        ],
    ]);

    register_rest_route(
        'aspen/v1',
        '/units/(?P<number>[0-9]{3})',
        [
            'methods' => WP_REST_Server::READABLE,
            'callback' => 'aspen_rest_get_unit',
            'permission_callback' => '__return_true',
        ]
    );
}

add_action('rest_api_init', 'aspen_register_rest_routes');

/**
 * Convert a WordPress apartment into public JSON data.
 */
function aspen_serialize_unit(int $post_id): array
{
    $terms = wp_get_post_terms(
        $post_id,
        'amenity',
        ['fields' => 'names']
    );

    $image_id = (int) get_field(
        'floor_plan_image',
        $post_id
    );

    return [
        'id' => $post_id,
        'title' => get_the_title($post_id),
        'unit_number' => (string) get_field(
            'unit_number', $post_id
        ),
        'floor' => (int) get_field(
            'floor_number', $post_id
        ),
        'bedrooms' => (int) get_field(
            'bedrooms', $post_id
        ),
        'bathrooms' => (float) get_field(
            'bathrooms', $post_id
        ),
        'square_footage' => (int) get_field(
            'square_footage', $post_id
        ),
        'monthly_rent' => (int) get_field(
            'monthly_rent', $post_id
        ),
        'availability' => (string) get_field(
            'availability', $post_id
        ),
        'amenities' => is_wp_error($terms)
            ? []
            : $terms,
        'floor_plan_image' => $image_id
            ? (wp_get_attachment_image_url(
                $image_id, 'large'
            ) ?: null)
            : null,
        'floor_plan_srcset' => $image_id
            ? (wp_get_attachment_image_srcset(
                $image_id, 'large'
            ) ?: null)
            : null,
        'floor_plan_alt' => $image_id
            ? (trim((string) get_post_meta(
                $image_id, '_wp_attachment_image_alt', true
            )) ?: null)
            : null,
        'permalink' => get_permalink($post_id),
    ];
}

/**
 * Retrieve and filter apartment inventory.
 */
function aspen_rest_get_units(
    WP_REST_Request $request
) {
    if (!function_exists('get_field')) {
        return new WP_Error(
            'aspen_acf_missing',
            'Apartment inventory is unavailable.',
            ['status' => 503]
        );
    }

    $meta_query = ['relation' => 'AND'];

    $filters = [
        'floor' => 'floor_number',
        'bedrooms' => 'bedrooms',
        'availability' => 'availability',
        'max_rent' => 'monthly_rent',
    ];

    foreach ($filters as $parameter => $field) {
        $value = $request->get_param($parameter);

        if ($value === null) {
            continue;
        }

        $meta_query[] = [
            'key' => $field,
            'value' => $value,
            'compare' => $parameter === 'max_rent'
                ? '<='
                : '=',
            'type' => $parameter === 'availability'
                ? 'CHAR'
                : 'NUMERIC',
        ];
    }

    $args = [
        'post_type' => 'unit',
        'post_status' => 'publish',
        'posts_per_page' => -1,
        'meta_key' => 'unit_number',
        'orderby' => 'meta_value_num',
        'order' => 'ASC',
        'fields' => 'ids',
    ];

    if (count($meta_query) > 1) {
        $args['meta_query'] = $meta_query;
    }

    $ids = get_posts($args);

    $units = array_map(
        'aspen_serialize_unit',
        $ids
    );

    return rest_ensure_response([
        'count' => count($units),
        'units' => $units,
    ]);
}

/**
 * Retrieve a single apartment by unit number.
 */
function aspen_rest_get_unit(
    WP_REST_Request $request
) {
    if (!function_exists('get_field')) {
        return new WP_Error(
            'aspen_acf_missing',
            'Apartment inventory is unavailable.',
            ['status' => 503]
        );
    }

    $ids = get_posts([
        'post_type' => 'unit',
        'post_status' => 'publish',
        'meta_key' => 'unit_number',
        'meta_value' => $request['number'],
        'posts_per_page' => 1,
        'fields' => 'ids',
    ]);

    if (!$ids) {
        return new WP_Error(
            'aspen_unit_not_found',
            'Apartment unit not found.',
            ['status' => 404]
        );
    }

    return rest_ensure_response(
        aspen_serialize_unit((int) $ids[0])
    );
}
