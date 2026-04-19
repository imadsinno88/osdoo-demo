<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PlatformSetting extends Model
{
    protected $fillable = [
        'platform_name',
        'platform_logo',
        'platform_favicon',
        'support_email',
        'support_phone',
        'facebook_url',
        'instagram_url',
        'whatsapp_url',
        'x_url',
        'linkedin_url',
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
    ];

    protected $casts = [
        'show_features_section' => 'boolean',
        'show_restaurants_section' => 'boolean',
        'show_pricing_section' => 'boolean',
        'show_social_links' => 'boolean',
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
