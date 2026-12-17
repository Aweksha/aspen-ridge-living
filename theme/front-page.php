<?php

defined('ABSPATH') || exit;

$context = \Timber\Timber::context();

$context['property'] = [
    'name' => 'Aspen Ridge Living',
    'location' => 'Denver, Colorado',
    'tagline' => 'Elevated living. Naturally connected.',
    'description' => 'Discover thoughtfully designed apartment homes inspired by the beauty of Colorado.',
    'total_units' => 12,
    'total_floors' => 2
];

\Timber\Timber::render('front-page.twig', $context);
