<?php

defined('ABSPATH') || exit;

$context = \Timber\Timber::context();
$post = \Timber\Timber::get_post();

$context['post'] = $post;
$context['unit'] = aspen_unit_view($post->ID);

\Timber\Timber::render('single-unit.twig', $context);
