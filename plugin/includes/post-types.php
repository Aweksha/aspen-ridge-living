<?php

defined('ABSPATH') || exit;

function aspen_register_unit_post_type(): void
{
    register_post_type('unit', [
        'labels' => [
            'name' => 'Apartment Units',
            'singular_name' => 'Apartment Unit',
            'add_new_item' => 'Add New Apartment Unit',
            'edit_item' => 'Edit Apartment Unit',
            'all_items' => 'All Apartment Units',
            'search_items' => 'Search Apartment Units',
            'not_found' => 'No apartment units found',
        ],
        'public' => true,
        'show_in_rest' => true,
        'has_archive' => true,
        'menu_icon' => 'dashicons-building',
        'menu_position' => 5,
        'rewrite' => ['slug' => 'apartments'],
        'supports' => [
            'title',
            'editor',
            'thumbnail',
            'excerpt',
            'custom-fields'
        ],
    ]);
}

add_action('init', 'aspen_register_unit_post_type');

/**
 * Use the classic editor for structured apartment inventory.
 */
add_filter('use_block_editor_for_post_type', function ($use_block_editor, $post_type) {
    if ($post_type === 'unit') {
        return false;
    }

    return $use_block_editor;
}, 10, 2);
