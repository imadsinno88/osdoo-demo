<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PlatformSetting extends Model
{
    protected $fillable = [
        'platform_name',
        'platform_logo',
        'platform_favicon',
        'brand_display_mode',
        'header_logo_position',
        'footer_logo_position',
        'support_email',
        'support_phone',
        'facebook_url',
        'instagram_url',
        'whatsapp_url',
        'x_url',
        'linkedin_url',
        'tiktok_url',
        'website_url',
        'homepage_variant',
        'hero_title',
        'hero_subtitle',
        'hero_cta_text',
        'hero_cta_secondary',
        'show_features_section',
        'show_restaurants_section',
        'show_pricing_section',
        'primary_color',
        'secondary_color',
        'show_social_links',
        'footer_text',
        'show_footer',
        'show_footer_links',
        'homepage_sections',
        'pages_config',
        'show_admin_restaurants_total',
        'show_admin_restaurants_active',
        'show_admin_restaurants_disabled',
        'show_admin_restaurants_verified',
        'show_public_restaurants_stats',
        'stripe_publishable_key',
        'stripe_secret_key',
        'stripe_webhook_secret',
        // Public Marketplace (Discover page) — hero
        'public_marketplace_enabled',
        'public_marketplace_heading',
        'public_marketplace_subheading',
        'public_marketplace_search_placeholder',
        'public_marketplace_show_location_label',
        // Categories
        'public_marketplace_show_categories',
        'public_marketplace_category_order',
        // Promo hero banner
        'public_marketplace_show_hero_promo',
        'public_marketplace_hero_promo_label',
        'public_marketplace_hero_promo_title',
        'public_marketplace_hero_promo_subtitle',
        'public_marketplace_hero_promo_cta_text',
        'public_marketplace_hero_promo_cta_target',
        'public_marketplace_hero_promo_image',
        'public_marketplace_promo_banners',
        'discover_categories',
        'discover_sections',
        // Deals carousel
        'public_marketplace_show_deals_carousel',
        'public_marketplace_deals_title',
        'public_marketplace_deals_subtitle',
        'public_marketplace_deals_limit',
        // Listings display
        'public_marketplace_show_featured_section',
        'public_marketplace_show_sponsored_section',
        'public_marketplace_show_rating',
        'public_marketplace_show_review_count',
        'public_marketplace_show_delivery_time',
        'public_marketplace_show_price_level',
        'public_marketplace_show_tags',
        'platform_delivery_pricing_mode',
        'platform_delivery_price_per_km',
        'platform_minimum_delivery_fee',
        'platform_max_delivery_distance_km',
        'platform_flat_delivery_fee',
        'enable_map_picker',
        'google_maps_api_key',
        'maintenance_enabled',
        'maintenance_title',
        'maintenance_message',
        'maintenance_support_text',
        'maintenance_allow_admin_access',
        'maintenance_allow_owner_access',
    ];

    protected $casts = [
        'show_features_section' => 'boolean',
        'show_restaurants_section' => 'boolean',
        'show_pricing_section' => 'boolean',
        'show_social_links' => 'boolean',
        'show_footer' => 'boolean',
        'show_footer_links' => 'boolean',
        'homepage_sections' => 'array',
        'pages_config' => 'array',
        'show_admin_restaurants_total' => 'boolean',
        'show_admin_restaurants_active' => 'boolean',
        'show_admin_restaurants_disabled' => 'boolean',
        'show_admin_restaurants_verified' => 'boolean',
        'show_public_restaurants_stats' => 'boolean',
        'stripe_secret_key' => 'encrypted',
        'stripe_webhook_secret' => 'encrypted',
        // Public Marketplace casts
        'public_marketplace_enabled' => 'boolean',
        'public_marketplace_show_location_label' => 'boolean',
        'public_marketplace_show_categories' => 'boolean',
        'public_marketplace_category_order' => 'array',
        'public_marketplace_show_hero_promo' => 'boolean',
        'public_marketplace_promo_banners' => 'array',
        'discover_categories' => 'array',
        'discover_sections' => 'array',
        'public_marketplace_show_deals_carousel' => 'boolean',
        'public_marketplace_deals_limit' => 'integer',
        'public_marketplace_show_featured_section' => 'boolean',
        'public_marketplace_show_sponsored_section' => 'boolean',
        'public_marketplace_show_rating' => 'boolean',
        'public_marketplace_show_review_count' => 'boolean',
        'public_marketplace_show_delivery_time' => 'boolean',
        'public_marketplace_show_price_level' => 'boolean',
        'public_marketplace_show_tags' => 'boolean',
        'platform_delivery_price_per_km' => 'decimal:4',
        'platform_minimum_delivery_fee' => 'decimal:2',
        'platform_max_delivery_distance_km' => 'decimal:2',
        'platform_flat_delivery_fee' => 'decimal:2',
        'enable_map_picker' => 'boolean',
        'maintenance_enabled' => 'boolean',
        'maintenance_allow_admin_access' => 'boolean',
        'maintenance_allow_owner_access' => 'boolean',
    ];

    public static function current(): self
    {
        $settings = static::query()->first();

        if ($settings) {
            return $settings;
        }

        return static::query()->create([
            'platform_name' => 'Osdoo',
        ]);
    }
}
