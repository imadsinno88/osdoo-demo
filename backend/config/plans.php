<?php

/**
 * Default enforcement rules when a restaurant has no active subscription, or
 * when a plan omits a key. Limits are always finite unless the plan
 * explicitly uses -1 (or "unlimited") for a given key — see
 * Restaurant::featureLimit().
 */
return [

    'default_enforcement' => [
        'stories' => false,
        'max_items' => 20,
        'max_categories' => 5,
        'max_marketplace_categories' => 0,
        'max_store_banners' => 0,
        'max_store_sections' => 0,
        'max_marketplace_promotions' => 0,
        'analytics' => false,
        'pdf_export' => false,
        'pos' => false,
        'campaigns' => false,
        'smart_ranking' => true,
    ],
];
