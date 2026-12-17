<?php

defined('ABSPATH') || exit;

function aspen_register_custom_fields(): void
{
    if (!function_exists('acf_add_local_field_group')) {
        return;
    }

    acf_add_local_field_group([
        'key' => 'group_aspen_unit_details',
        'title' => 'Apartment Details',
        'fields' => [
            [
                'key' => 'field_aspen_unit_number',
                'label' => 'Unit Number',
                'name' => 'unit_number',
                'type' => 'text',
                'required' => 1,
                'maxlength' => 10,
            ],
            [
                'key' => 'field_aspen_floor_number',
                'label' => 'Floor',
                'name' => 'floor_number',
                'type' => 'select',
                'choices' => [
                    '1' => 'Floor 1',
                    '2' => 'Floor 2',
                ],
                'required' => 1,
                'return_format' => 'value',
            ],
            [
                'key' => 'field_aspen_bedrooms',
                'label' => 'Bedrooms',
                'name' => 'bedrooms',
                'type' => 'number',
                'required' => 1,
                'min' => 0,
                'max' => 3,
                'step' => 1,
            ],
            [
                'key' => 'field_aspen_bathrooms',
                'label' => 'Bathrooms',
                'name' => 'bathrooms',
                'type' => 'number',
                'required' => 1,
                'min' => 1,
                'max' => 3,
                'step' => 0.5,
            ],
            [
                'key' => 'field_aspen_square_footage',
                'label' => 'Square Footage',
                'name' => 'square_footage',
                'type' => 'number',
                'required' => 1,
                'min' => 300,
                'max' => 3000,
                'step' => 1,
                'append' => 'sq ft',
            ],
            [
                'key' => 'field_aspen_monthly_rent',
                'label' => 'Monthly Rent',
                'name' => 'monthly_rent',
                'type' => 'number',
                'required' => 1,
                'min' => 0,
                'step' => 1,
                'prepend' => '$',
                'append' => '/ month',
            ],
            [
                'key' => 'field_aspen_availability',
                'label' => 'Availability',
                'name' => 'availability',
                'type' => 'select',
                'required' => 1,
                'choices' => [
                    'available' => 'Available',
                    'reserved' => 'Reserved',
                    'occupied' => 'Occupied',
                ],
                'default_value' => 'available',
                'return_format' => 'value',
            ],
            [
                'key' => 'field_aspen_floor_plan_image',
                'label' => 'Floor Plan Image',
                'name' => 'floor_plan_image',
                'type' => 'image',
                'return_format' => 'id',
                'preview_size' => 'medium',
                'library' => 'all',
                'mime_types' => 'jpg,jpeg,png,webp',
            ],
        ],
        'location' => [
            [
                [
                    'param' => 'post_type',
                    'operator' => '==',
                    'value' => 'unit',
                ],
            ],
        ],
        'position' => 'normal',
        'style' => 'default',
        'active' => true,
        'show_in_rest' => 1,
    ]);
}

add_action('acf/init', 'aspen_register_custom_fields');
