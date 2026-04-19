<?php

$frontendUrl = env('FRONTEND_URL', 'http://localhost:5173');
$frontendUrlAlt = env('FRONTEND_URL_ALT', 'http://127.0.0.1:5173');

$allowedOrigins = array_values(array_filter([
    $frontendUrl,
    $frontendUrlAlt,
]));

return [

    'paths' => [
        'api/*',
        'broadcasting/auth',
        'sanctum/csrf-cookie',
    ],

    'allowed_methods' => ['*'],

    'allowed_origins' => $allowedOrigins,

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => false,

];