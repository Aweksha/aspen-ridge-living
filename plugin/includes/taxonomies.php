<?php

defined('ABSPATH') || exit;

function aspen_register_amenity_taxonomy(): void
{
    register_taxonomy('amenity', ['unit'], [
        'labels' => [
            'name' => 'Amenities',
            'singular_name' => 'Amenity',
            'search_items' => 'Search Amenities',
            'all_items' => 'All Amenities',
            'edit_item' => 'Edit Amenity',
            'add_new_item' => 'Add New Amenity',
        ],
        'public' => true,
        'hierarchical' => false,
        'show_in_rest' => true,
        'show_admin_column' => true,
        'rewrite' => ['slug' => 'amenities'],
    ]);
}

add_action('init', 'aspen_register_amenity_taxonomy');
