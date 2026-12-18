<?php

defined('ABSPATH') || exit;

$context = \Timber\Timber::context();

$unit_count = post_type_exists('unit')
    ? (int) wp_count_posts('unit')->publish
    : 0;

$inventory = aspen_home_inventory();

$context['property'] = [
    'name' => 'Aspen Ridge Living',
    'location' => 'Denver, Colorado',
    'tagline' => 'Pick a floor. Pick a home. See the price.',
    'description' => sprintf(
        'A fictional %d-home Denver property, built to show an interactive floor-map explorer in WordPress.',
        $inventory['total'] ?: $unit_count
    ),
    'total_units' => $inventory['total'] ?: $unit_count,
    'total_floors' => $inventory['floors'] ?: 2,
];

$context['inventory'] = $inventory;

$context['features'] = aspen_home_features($unit_count);

$context['community'] = [
    [
        'icon' => 'terrace',
        'title' => 'Rooftop terrace',
        'text' => 'Shared seating and grills facing the Front Range.',
        'featured' => true,
    ],
    [
        'icon' => 'fitness',
        'title' => 'Fitness studio',
        'text' => 'A bright studio with cardio and strength equipment.',
    ],
    [
        'icon' => 'bike',
        'title' => 'Secure bike room',
        'text' => 'Indoor storage with a repair stand and air pump.',
    ],
    [
        'icon' => 'paw',
        'title' => 'Pet wash station',
        'text' => 'Every home is pet friendly, with a wash station by the side door.',
    ],
];

\Timber\Timber::render('front-page.twig', $context);
