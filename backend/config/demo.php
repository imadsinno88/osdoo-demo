<?php

return [
    'enabled' => env('DEMO_MODE', false),

    'message' => 'This action is disabled in demo mode.',

    'protected_user_emails' => [
        'admin@osdoo.demo',
        'owner@osdoo.demo',
        'grocery@osdoo.demo',
        'driver@osdoo.demo',
    ],

    'legacy_demo_user_emails' => [
        'admin@osdoo.test',
        'owner@osdoo.test',
        'grocery@osdoo.test',
    ],

    'protected_restaurant_slugs' => [
        'osdoo-demo',
        'freshmart-demo',
        'cedar-table-demo',
        'urban-basket-demo',
        'market-kitchen-demo',
    ],

    'protected_marketplace_category_slugs' => [
        'grocery',
        'restaurants',
        'beauty',
        'electronics',
        'fruits-vegetables',
        'meat-fish',
        'fresh-chicken',
        'fresh-meat',
        'fresh-fish',
        'frozen-chicken',
        'frozen-beef',
        'pantry',
        'bakery',
        'ready-to-eat',
    ],
];
