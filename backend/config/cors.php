<?php

return [

    'paths' => ['api/*', 'broadcasting/auth', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    'allowed_origins' => array_values(array_filter([
    env('FRONTEND_URL', 'http://localhost:5173'),
    env('FRONTEND_URL_ALT', 'http://127.0.0.1:5173'),
    env('FRONTEND_URL_PROD', 'https://www.osdoo.com'),
    env('FRONTEND_URL_PROD_ALT', 'https://osdoo.com'),
    'https://osdoo-demo-1.onrender.com',
])),

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => true,

];
