<?php

return [

    'postmark' => [
        'token' => env('POSTMARK_TOKEN'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'resend' => [
        'key' => env('RESEND_KEY'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'montypay' => [
        'payment_url' => env('MONTYPAY_PAYMENT_URL', 'https://test.apiurl.com'),
        'webhook_ips' => array_values(array_filter(array_map(
            'trim',
            explode(',', (string) env('MONTYPAY_WEBHOOK_IPS', ''))
        ))),
    ],

    'stripe' => [
        'secret' => env('STRIPE_SECRET_KEY'),
        'webhook_secret' => env('STRIPE_WEBHOOK_SECRET'),
        'connect_country' => env('STRIPE_CONNECT_COUNTRY', 'US'),
    ],

];
