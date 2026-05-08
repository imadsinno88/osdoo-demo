<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PlatformSetting;
use App\Support\PublicMediaStorage;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class PlatformSettingController extends Controller
{
    private const MASKED_SECRET = '••••••••';

    public function publicShow()
    {
        return response()->json([
            'success' => true,
            'settings' => $this->serializeSettings(PlatformSetting::current()),
        ]);
    }

    public function show(Request $request)
    {
        if (!$this->isPlatformAdmin($request)) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized.',
            ], 403);
        }

        return response()->json([
            'success' => true,
            'settings' => $this->serializeSettings(PlatformSetting::current()),
        ]);
    }

    public function update(Request $request)
    {
        if (!$this->isPlatformAdmin($request)) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized.',
            ], 403);
        }

        $validated = $request->validate([
            'platform_name' => ['required', 'string', 'max:255'],
            'platform_logo' => ['nullable', 'string', 'max:2048'],
            'platform_favicon' => ['nullable', 'string', 'max:2048'],
            'brand_display_mode' => ['nullable', 'in:logo_only,text_only,logo_and_text'],
            'header_logo_position' => ['nullable', 'in:left,center'],
            'footer_logo_position' => ['nullable', 'in:left,center'],
            'support_email' => ['nullable', 'email', 'max:255'],
            'support_phone' => ['nullable', 'string', 'max:255'],
            'facebook_url' => ['nullable', 'url', 'max:2048'],
            'instagram_url' => ['nullable', 'url', 'max:2048'],
            'whatsapp_url' => ['nullable', 'url', 'max:2048'],
            'x_url' => ['nullable', 'url', 'max:2048'],
            'linkedin_url' => ['nullable', 'url', 'max:2048'],
            'tiktok_url' => ['nullable', 'url', 'max:2048'],
            'website_url' => ['nullable', 'url', 'max:2048'],
            'homepage_variant' => ['nullable', 'in:A,B,C'],
            'hero_title' => ['nullable', 'string', 'max:255'],
            'hero_subtitle' => ['nullable', 'string', 'max:1000'],
            'hero_cta_text' => ['nullable', 'string', 'max:255'],
            'hero_cta_secondary' => ['nullable', 'string', 'max:255'],
            'show_features_section' => ['nullable', 'boolean'],
            'show_restaurants_section' => ['nullable', 'boolean'],
            'show_pricing_section' => ['nullable', 'boolean'],
            'primary_color' => ['nullable', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'secondary_color' => ['nullable', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'show_social_links' => ['nullable', 'boolean'],
            'footer_text' => ['nullable', 'string', 'max:255'],
            'show_footer' => ['nullable', 'boolean'],
            'show_footer_links' => ['nullable', 'boolean'],
            'homepage_sections' => ['nullable', 'array'],
            'homepage_sections.*.key' => ['nullable', 'string', 'max:80'],
            'homepage_sections.*.enabled' => ['nullable', 'boolean'],
            'pages_config' => ['nullable', 'array'],
            'pages_config.*.slug' => ['nullable', 'string', 'max:120'],
            'pages_config.*.title' => ['nullable', 'string', 'max:255'],
            'pages_config.*.subtitle' => ['nullable', 'string', 'max:500'],
            'pages_config.*.content' => ['nullable', 'string', 'max:10000'],
            'pages_config.*.published' => ['nullable', 'boolean'],
            'pages_config.*.seo_title' => ['nullable', 'string', 'max:255'],
            'pages_config.*.seo_description' => ['nullable', 'string', 'max:500'],
            'show_admin_restaurants_total' => ['nullable', 'boolean'],
            'show_admin_restaurants_active' => ['nullable', 'boolean'],
            'show_admin_restaurants_disabled' => ['nullable', 'boolean'],
            'show_admin_restaurants_verified' => ['nullable', 'boolean'],
            'show_public_restaurants_stats' => ['nullable', 'boolean'],
            'stripe_publishable_key' => ['nullable', 'string', 'max:255'],
            'stripe_secret_key' => ['nullable', 'string', 'max:500'],
            'stripe_webhook_secret' => ['nullable', 'string', 'max:500'],
            // Public Marketplace / Discover page ---------------------------
            'public_marketplace_enabled' => ['nullable', 'boolean'],
            'public_marketplace_heading' => ['nullable', 'string', 'max:255'],
            'public_marketplace_subheading' => ['nullable', 'string', 'max:500'],
            'public_marketplace_search_placeholder' => ['nullable', 'string', 'max:255'],
            'public_marketplace_show_location_label' => ['nullable', 'boolean'],
            'public_marketplace_show_categories' => ['nullable', 'boolean'],
            'public_marketplace_category_order' => ['nullable', 'array'],
            'public_marketplace_category_order.*' => ['nullable', 'string', 'max:60'],
            'public_marketplace_show_hero_promo' => ['nullable', 'boolean'],
            'public_marketplace_hero_promo_label' => ['nullable', 'string', 'max:120'],
            'public_marketplace_hero_promo_title' => ['nullable', 'string', 'max:255'],
            'public_marketplace_hero_promo_subtitle' => ['nullable', 'string', 'max:500'],
            'public_marketplace_hero_promo_cta_text' => ['nullable', 'string', 'max:120'],
            'public_marketplace_hero_promo_cta_target' => ['nullable', 'string', 'max:255'],
            'public_marketplace_hero_promo_image' => ['nullable', 'string', 'max:2048'],
            'public_marketplace_promo_banners' => ['nullable', 'array'],
            'public_marketplace_promo_banners.*.id' => ['nullable', 'string', 'max:120'],
            'public_marketplace_promo_banners.*.image' => ['nullable', 'string', 'max:2048'],
            'public_marketplace_promo_banners.*.title' => ['nullable', 'string', 'max:255'],
            'public_marketplace_promo_banners.*.subtitle' => ['nullable', 'string', 'max:500'],
            'public_marketplace_promo_banners.*.cta_text' => ['nullable', 'string', 'max:120'],
            'public_marketplace_promo_banners.*.cta_link' => ['nullable', 'string', 'max:2048'],
            'public_marketplace_promo_banners.*.active' => ['nullable', 'boolean'],
            'public_marketplace_promo_banners.*.sort_order' => ['nullable', 'integer', 'min:0', 'max:1000'],
            'promo_banners' => ['nullable', 'array'],
            'promo_banners.*.image' => ['nullable', 'string', 'max:2048'],
            'promo_banners.*.title' => ['nullable', 'string', 'max:255'],
            'promo_banners.*.subtitle' => ['nullable', 'string', 'max:500'],
            'promo_banners.*.cta_text' => ['nullable', 'string', 'max:120'],
            'promo_banners.*.cta_link' => ['nullable', 'string', 'max:2048'],
            'promo_banners.*.active' => ['nullable', 'boolean'],
            'promo_banners.*.order' => ['nullable', 'integer', 'min:0', 'max:1000'],
            'discover_categories' => ['nullable', 'array'],
            'discover_categories.*.id' => ['nullable', 'string', 'max:120'],
            'discover_categories.*.name' => ['nullable', 'string', 'max:120'],
            'discover_categories.*.key' => ['nullable', 'string', 'max:80'],
            'discover_categories.*.image' => ['nullable', 'string', 'max:2048'],
            'discover_categories.*.active' => ['nullable', 'boolean'],
            'discover_categories.*.order' => ['nullable', 'integer', 'min:0', 'max:1000'],
            'discover_sections' => ['nullable', 'array'],
            'discover_sections.*.id' => ['nullable', 'string', 'max:120'],
            'discover_sections.*.title' => ['nullable', 'string', 'max:180'],
            'discover_sections.*.subtitle' => ['nullable', 'string', 'max:500'],
            'discover_sections.*.type' => ['nullable', 'in:featured,restaurants,stores,grocery,hybrid,custom'],
            'discover_sections.*.style' => ['nullable', 'in:carousel,grid,compact'],
            'discover_sections.*.business_ids' => ['nullable', 'array'],
            'discover_sections.*.business_ids.*' => ['nullable', 'integer', 'min:1'],
            'discover_sections.*.active' => ['nullable', 'boolean'],
            'discover_sections.*.order' => ['nullable', 'integer', 'min:0', 'max:1000'],
            'public_marketplace_show_deals_carousel' => ['nullable', 'boolean'],
            'public_marketplace_deals_title' => ['nullable', 'string', 'max:255'],
            'public_marketplace_deals_subtitle' => ['nullable', 'string', 'max:500'],
            'public_marketplace_deals_limit' => ['nullable', 'integer', 'min:1', 'max:24'],
            'public_marketplace_show_featured_section' => ['nullable', 'boolean'],
            'public_marketplace_show_sponsored_section' => ['nullable', 'boolean'],
            'public_marketplace_show_rating' => ['nullable', 'boolean'],
            'public_marketplace_show_review_count' => ['nullable', 'boolean'],
            'public_marketplace_show_delivery_time' => ['nullable', 'boolean'],
            'public_marketplace_show_price_level' => ['nullable', 'boolean'],
            'public_marketplace_show_tags' => ['nullable', 'boolean'],
            'platform_delivery_pricing_mode' => ['nullable', 'string', 'in:owner_only,platform_only,both'],
            'platform_delivery_price_per_km' => ['nullable', 'numeric', 'min:0'],
            'platform_minimum_delivery_fee' => ['nullable', 'numeric', 'min:0'],
            'platform_max_delivery_distance_km' => ['nullable', 'numeric', 'min:0'],
            'platform_flat_delivery_fee' => ['nullable', 'numeric', 'min:0'],
            'enable_map_picker' => ['nullable', 'boolean'],
            'google_maps_api_key' => ['nullable', 'string', 'max:2048'],
            'maintenance_enabled' => ['nullable', 'boolean'],
            'maintenance_title' => ['nullable', 'string', 'max:255'],
            'maintenance_message' => ['nullable', 'string', 'max:5000'],
            'maintenance_support_text' => ['nullable', 'string', 'max:500'],
            'maintenance_allow_admin_access' => ['nullable', 'boolean'],
            'maintenance_allow_owner_access' => ['nullable', 'boolean'],
        ]);

        $settings = PlatformSetting::current();
        $validated = $this->prepareSecretUpdates($validated);
        foreach (['platform_logo', 'platform_favicon'] as $key) {
            if (array_key_exists($key, $validated)) {
                $validated[$key] = $this->normalizePlatformMediaValue($validated[$key]);
            }
        }
        foreach ([
            'public_marketplace_hero_promo_image',
        ] as $key) {
            if (array_key_exists($key, $validated)) {
                $validated[$key] = $this->normalizePlatformMediaValue($validated[$key]);
            }
        }
        $incomingPromoBanners = array_key_exists('promo_banners', $validated)
            ? $validated['promo_banners']
            : ($validated['public_marketplace_promo_banners'] ?? null);
        unset($validated['promo_banners']);
        if (!Schema::hasColumn('platform_settings', 'public_marketplace_promo_banners')) {
            unset($validated['public_marketplace_promo_banners']);
        } elseif ($incomingPromoBanners !== null) {
            $validated['public_marketplace_promo_banners'] = $this->promoBanners($incomingPromoBanners);
        }

        if (!Schema::hasColumn('platform_settings', 'discover_categories')) {
            unset($validated['discover_categories']);
        } elseif (array_key_exists('discover_categories', $validated)) {
            $validated['discover_categories'] = $this->discoverCategories($validated['discover_categories']);
        }

        if (!Schema::hasColumn('platform_settings', 'discover_sections')) {
            unset($validated['discover_sections']);
        } elseif (array_key_exists('discover_sections', $validated)) {
            $validated['discover_sections'] = $this->discoverSections($validated['discover_sections']);
        }
        if (!Schema::hasColumn('platform_settings', 'enable_map_picker')) {
            unset($validated['enable_map_picker']);
        }
        if (!Schema::hasColumn('platform_settings', 'google_maps_api_key')) {
            unset($validated['google_maps_api_key']);
        }
        $settings->fill($validated);
        $settings->save();

        return response()->json([
            'success' => true,
            'message' => 'Platform settings saved successfully.',
            'settings' => $this->serializeSettings($settings),
        ]);
    }

    private function serializeSettings(PlatformSetting $settings): array
    {
        $platformLogo = $this->normalizePlatformMediaValue($settings->platform_logo);
        $platformFavicon = $this->normalizePlatformMediaValue($settings->platform_favicon);

        if (
            $platformLogo !== (string) ($settings->platform_logo ?? '') ||
            $platformFavicon !== (string) ($settings->platform_favicon ?? '')
        ) {
            $settings->forceFill([
                'platform_logo' => $platformLogo,
                'platform_favicon' => $platformFavicon,
            ])->save();
        }

        return [
            'platform_name' => $settings->platform_name ?: 'Osdoo',
            'platform_logo' => $this->publicStorageAsset($platformLogo),
            'platform_favicon' => $this->publicStorageAsset($platformFavicon),
            'brand_display_mode' => in_array($settings->brand_display_mode, ['logo_only', 'text_only', 'logo_and_text'], true)
                ? $settings->brand_display_mode
                : 'logo_and_text',
            'header_logo_position' => in_array($settings->header_logo_position, ['left', 'center'], true)
                ? $settings->header_logo_position
                : 'left',
            'footer_logo_position' => in_array($settings->footer_logo_position, ['left', 'center'], true)
                ? $settings->footer_logo_position
                : 'left',
            'support_email' => $settings->support_email,
            'support_phone' => $settings->support_phone,
            'facebook_url' => $settings->facebook_url,
            'instagram_url' => $settings->instagram_url,
            'whatsapp_url' => $settings->whatsapp_url,
            'x_url' => $settings->x_url,
            'linkedin_url' => $settings->linkedin_url,
            'tiktok_url' => $settings->tiktok_url,
            'website_url' => $settings->website_url,
            'homepage_variant' => in_array($settings->homepage_variant, ['A', 'B', 'C'], true)
                ? $settings->homepage_variant
                : 'A',
            'hero_title' => $settings->hero_title,
            'hero_subtitle' => $settings->hero_subtitle,
            'hero_cta_text' => $settings->hero_cta_text,
            'hero_cta_secondary' => $settings->hero_cta_secondary,
            'show_features_section' => (bool) ($settings->show_features_section ?? true),
            'show_restaurants_section' => (bool) ($settings->show_restaurants_section ?? true),
            'show_pricing_section' => (bool) ($settings->show_pricing_section ?? true),
            'primary_color' => $settings->primary_color ?: '#14B8A6',
            'secondary_color' => $settings->secondary_color ?: '#0F172A',
            'show_social_links' => (bool) ($settings->show_social_links ?? true),
            'footer_text' => $settings->footer_text,
            'show_footer' => (bool) ($settings->show_footer ?? true),
            'show_footer_links' => (bool) ($settings->show_footer_links ?? true),
            'homepage_sections' => $this->homepageSections($settings->homepage_sections),
            'pages_config' => $this->pagesConfig($settings->pages_config),
            'show_admin_restaurants_total' => (bool) ($settings->show_admin_restaurants_total ?? true),
            'show_admin_restaurants_active' => (bool) ($settings->show_admin_restaurants_active ?? true),
            'show_admin_restaurants_disabled' => (bool) ($settings->show_admin_restaurants_disabled ?? true),
            'show_admin_restaurants_verified' => (bool) ($settings->show_admin_restaurants_verified ?? true),
            'show_public_restaurants_stats' => (bool) ($settings->show_public_restaurants_stats ?? true),
            'stripe_publishable_key' => $this->isPlatformAdmin(request())
                ? $settings->stripe_publishable_key
                : null,
            'stripe_secret_key' => $this->isPlatformAdmin(request())
                ? $this->maskedSecret($settings->stripe_secret_key)
                : null,
            'stripe_webhook_secret' => $this->isPlatformAdmin(request())
                ? $this->maskedSecret($settings->stripe_webhook_secret)
                : null,
            // Public Marketplace (Discover page) ---------------------------
            'public_marketplace_enabled' => (bool) ($settings->public_marketplace_enabled ?? true),
            'public_marketplace_heading' => $settings->public_marketplace_heading,
            'public_marketplace_subheading' => $settings->public_marketplace_subheading,
            'public_marketplace_search_placeholder' => $settings->public_marketplace_search_placeholder,
            'public_marketplace_show_location_label' => (bool) ($settings->public_marketplace_show_location_label ?? true),
            'public_marketplace_show_categories' => (bool) ($settings->public_marketplace_show_categories ?? true),
            'public_marketplace_category_order' => $this->categoryOrder($settings->public_marketplace_category_order),
            'public_marketplace_show_hero_promo' => (bool) ($settings->public_marketplace_show_hero_promo ?? true),
            'public_marketplace_hero_promo_label' => $settings->public_marketplace_hero_promo_label,
            'public_marketplace_hero_promo_title' => $settings->public_marketplace_hero_promo_title,
            'public_marketplace_hero_promo_subtitle' => $settings->public_marketplace_hero_promo_subtitle,
            'public_marketplace_hero_promo_cta_text' => $settings->public_marketplace_hero_promo_cta_text,
            'public_marketplace_hero_promo_cta_target' => $settings->public_marketplace_hero_promo_cta_target,
            'public_marketplace_hero_promo_image' => $this->publicStorageAsset($settings->public_marketplace_hero_promo_image),
            'public_marketplace_promo_banners' => $this->promoBanners(
                Schema::hasColumn('platform_settings', 'public_marketplace_promo_banners')
                    ? $settings->public_marketplace_promo_banners
                    : []
            ),
            'promo_banners' => $this->promoBanners(
                Schema::hasColumn('platform_settings', 'public_marketplace_promo_banners')
                    ? $settings->public_marketplace_promo_banners
                    : []
            ),
            'discover_categories' => $this->discoverCategories(
                Schema::hasColumn('platform_settings', 'discover_categories')
                    ? $settings->discover_categories
                    : []
            ),
            'discover_sections' => $this->discoverSections(
                Schema::hasColumn('platform_settings', 'discover_sections')
                    ? $settings->discover_sections
                    : []
            ),
            'public_marketplace_show_deals_carousel' => (bool) ($settings->public_marketplace_show_deals_carousel ?? true),
            'public_marketplace_deals_title' => $settings->public_marketplace_deals_title,
            'public_marketplace_deals_subtitle' => $settings->public_marketplace_deals_subtitle,
            'public_marketplace_deals_limit' => $this->dealsLimit($settings->public_marketplace_deals_limit),
            'public_marketplace_show_featured_section' => (bool) ($settings->public_marketplace_show_featured_section ?? true),
            'public_marketplace_show_sponsored_section' => (bool) ($settings->public_marketplace_show_sponsored_section ?? true),
            'public_marketplace_show_rating' => (bool) ($settings->public_marketplace_show_rating ?? true),
            'public_marketplace_show_review_count' => (bool) ($settings->public_marketplace_show_review_count ?? true),
            'public_marketplace_show_delivery_time' => (bool) ($settings->public_marketplace_show_delivery_time ?? true),
            'public_marketplace_show_price_level' => (bool) ($settings->public_marketplace_show_price_level ?? true),
            'public_marketplace_show_tags' => (bool) ($settings->public_marketplace_show_tags ?? true),
            'platform_delivery_pricing_mode' => $this->platformDeliveryMode($settings),
            'platform_delivery_price_per_km' => $this->optionalPlatformFloat('platform_delivery_price_per_km', $settings, null),
            'platform_minimum_delivery_fee' => $this->optionalPlatformFloat('platform_minimum_delivery_fee', $settings, 0.0),
            'platform_max_delivery_distance_km' => $this->optionalPlatformFloat('platform_max_delivery_distance_km', $settings, null),
            'platform_flat_delivery_fee' => $this->optionalPlatformFloat('platform_flat_delivery_fee', $settings, 0.0),
            'enable_map_picker' => (bool) ($settings->enable_map_picker ?? false),
            'google_maps_api_key' => (string) ($settings->google_maps_api_key ?? ''),
            'maintenance_enabled' => (bool) ($settings->maintenance_enabled ?? false),
            'maintenance_title' => $settings->maintenance_title,
            'maintenance_message' => $settings->maintenance_message,
            'maintenance_support_text' => $settings->maintenance_support_text,
            'maintenance_allow_admin_access' => (bool) ($settings->maintenance_allow_admin_access ?? true),
            'maintenance_allow_owner_access' => (bool) ($settings->maintenance_allow_owner_access ?? false),
        ];
    }

    private function platformDeliveryMode(PlatformSetting $settings): string
    {
        if (!Schema::hasColumn('platform_settings', 'platform_delivery_pricing_mode')) {
            return 'both';
        }
        $m = strtolower(trim((string) ($settings->platform_delivery_pricing_mode ?? 'both')));

        return in_array($m, ['owner_only', 'platform_only', 'both'], true) ? $m : 'both';
    }

    /**
     * @return float|null Default when the column is missing or the value is null.
     */
    private function optionalPlatformFloat(string $column, PlatformSetting $settings, mixed $defaultWhenNull): mixed
    {
        if (!Schema::hasColumn('platform_settings', $column)) {
            return $defaultWhenNull;
        }
        $v = $settings->{$column} ?? null;
        if ($v === null) {
            return $defaultWhenNull;
        }

        return (float) $v;
    }

    private function categoryOrder($order): array
    {
        if (!is_array($order)) {
            return [];
        }

        return collect($order)
            ->map(fn ($value) => trim((string) $value))
            ->filter(fn ($value) => $value !== '')
            ->values()
            ->all();
    }

    private function dealsLimit($value): int
    {
        $limit = (int) $value;
        if ($limit < 1) {
            return 6;
        }
        if ($limit > 24) {
            return 24;
        }
        return $limit;
    }

    private function promoBanners($banners): array
    {
        if (!is_array($banners)) {
            return [];
        }

        return collect($banners)
            ->filter(fn ($row) => is_array($row))
            ->map(function ($row, $index) {
                return [
                    'id' => trim((string) ($row['id'] ?? ('banner-'.($index + 1)))),
                    'image' => $this->publicStorageAsset($row['image'] ?? ''),
                    'title' => trim((string) ($row['title'] ?? '')),
                    'subtitle' => trim((string) ($row['subtitle'] ?? '')),
                    'cta_text' => trim((string) ($row['cta_text'] ?? '')),
                    'cta_link' => trim((string) ($row['cta_link'] ?? '')),
                    'active' => (bool) ($row['active'] ?? true),
                    'order' => (int) ($row['order'] ?? $row['sort_order'] ?? ($index + 1)),
                ];
            })
            ->sortBy('order')
            ->values()
            ->all();
    }

    private function discoverCategories($categories): array
    {
        if (!is_array($categories)) {
            return [];
        }

        return collect($categories)
            ->filter(fn ($row) => is_array($row))
            ->map(function ($row, $index) {
                $id = trim((string) ($row['id'] ?? ''));
                if ($id === '') {
                    $id = 'cat_'.Str::lower(Str::ulid()->toBase32());
                }
                return [
                    'id' => $id,
                    'name' => trim((string) ($row['name'] ?? '')),
                    'key' => trim((string) ($row['key'] ?? '')),
                    'image' => $this->publicStorageAsset($row['image'] ?? ''),
                    'active' => (bool) ($row['active'] ?? true),
                    'order' => (int) ($row['order'] ?? ($index + 1)),
                ];
            })
            ->filter(fn ($row) => $row['name'] !== '' && $row['key'] !== '')
            ->sortBy('order')
            ->values()
            ->all();
    }

    private function discoverSections($sections): array
    {
        if (!is_array($sections)) {
            return [];
        }

        $allowedTypes = ['featured', 'restaurants', 'stores', 'grocery', 'hybrid', 'custom'];
        $allowedStyles = ['carousel', 'grid', 'compact'];

        return collect($sections)
            ->filter(fn ($row) => is_array($row))
            ->map(function ($row, $index) use ($allowedTypes, $allowedStyles) {
                $id = trim((string) ($row['id'] ?? ''));
                if ($id === '') {
                    $id = 'section_'.Str::lower(Str::ulid()->toBase32());
                }

                $type = strtolower(trim((string) ($row['type'] ?? 'featured')));
                if ($type === 'store') {
                    $type = 'stores';
                }
                if ($type === 'markets') {
                    $type = 'grocery';
                }
                if (!in_array($type, $allowedTypes, true)) {
                    $type = 'featured';
                }

                $style = strtolower(trim((string) ($row['style'] ?? 'carousel')));
                if (!in_array($style, $allowedStyles, true)) {
                    $style = 'carousel';
                }

                $ids = isset($row['business_ids']) && is_array($row['business_ids'])
                    ? collect($row['business_ids'])
                        ->map(fn ($id) => (int) $id)
                        ->filter(fn ($id) => $id > 0)
                        ->unique()
                        ->values()
                        ->all()
                    : [];

                return [
                    'id' => $id,
                    'title' => trim((string) ($row['title'] ?? '')),
                    'subtitle' => trim((string) ($row['subtitle'] ?? '')),
                    'type' => $type,
                    'style' => $style,
                    'business_ids' => $ids,
                    'active' => (bool) ($row['active'] ?? true),
                    'order' => (int) ($row['order'] ?? ($index + 1)),
                ];
            })
            ->filter(fn ($row) => $row['title'] !== '')
            ->sortBy('order')
            ->values()
            ->all();
    }

    private function prepareSecretUpdates(array $validated): array
    {
        foreach (['stripe_secret_key', 'stripe_webhook_secret'] as $key) {
            if (!array_key_exists($key, $validated)) {
                continue;
            }

            $value = trim((string) ($validated[$key] ?? ''));

            if ($value === '' || $value === self::MASKED_SECRET) {
                unset($validated[$key]);
                continue;
            }

            $validated[$key] = $value;
        }

        return $validated;
    }

    private function normalizePlatformMediaValue(mixed $value): string
    {
        return app(PublicMediaStorage::class)->normalizeForDatabase($value);
    }

    private function publicStorageAsset(mixed $value): string
    {
        return (string) (app(PublicMediaStorage::class)->publicUrl($value) ?? '');
    }

    private function maskedSecret(?string $value): ?string
    {
        return trim((string) $value) !== '' ? self::MASKED_SECRET : null;
    }

    private function homepageSections(?array $sections): array
    {
        $defaults = [
            ['key' => 'hero', 'enabled' => true],
            ['key' => 'features', 'enabled' => true],
            ['key' => 'restaurants', 'enabled' => true],
            ['key' => 'pricing', 'enabled' => true],
            ['key' => 'cta', 'enabled' => true],
            ['key' => 'footer', 'enabled' => true],
        ];

        if (!$sections) {
            return $defaults;
        }

        $known = collect($defaults)->keyBy('key');
        $configured = collect($sections)
            ->filter(fn ($section) => is_array($section) && isset($section['key']))
            ->map(function ($section) use ($known) {
                $key = (string) $section['key'];
                if (!$known->has($key)) {
                    return null;
                }

                return [
                    'key' => $key,
                    'enabled' => (bool) ($section['enabled'] ?? true),
                ];
            })
            ->filter()
            ->values()
            ->all();

        foreach ($defaults as $default) {
            if (!collect($configured)->contains('key', $default['key'])) {
                $configured[] = $default;
            }
        }

        return $configured;
    }

    private function pagesConfig(?array $pages): array
    {
        $defaults = [
            [
                'slug' => 'about',
                'title' => 'About Us',
                'subtitle' => 'Learn more about our restaurant ordering platform.',
                'content' => 'We help restaurants publish branded menus, receive orders, and manage customer experiences from one connected platform.',
                'published' => true,
                'seo_title' => 'About Us',
                'seo_description' => 'Learn more about the platform.',
            ],
            [
                'slug' => 'contact',
                'title' => 'Contact',
                'subtitle' => 'Reach the platform support team.',
                'content' => 'Use the support details configured by the platform owner to contact the team.',
                'published' => true,
                'seo_title' => 'Contact',
                'seo_description' => 'Contact platform support.',
            ],
            [
                'slug' => 'privacy',
                'title' => 'Privacy Policy',
                'subtitle' => 'How information is handled across the platform.',
                'content' => 'This page can be edited from the platform settings area. Add your privacy policy before launch.',
                'published' => true,
                'seo_title' => 'Privacy Policy',
                'seo_description' => 'Read the platform privacy policy.',
            ],
            [
                'slug' => 'terms',
                'title' => 'Terms of Use',
                'subtitle' => 'Usage terms for restaurants and customers.',
                'content' => 'This page can be edited from the platform settings area. Add your terms of use before launch.',
                'published' => true,
                'seo_title' => 'Terms of Use',
                'seo_description' => 'Read the platform terms of use.',
            ],
        ];

        if (!$pages) {
            return $defaults;
        }

        $configured = collect($pages)
            ->filter(fn ($page) => is_array($page) && !empty($page['slug']))
            ->map(function ($page) {
                return [
                    'slug' => trim((string) ($page['slug'] ?? '')),
                    'title' => trim((string) ($page['title'] ?? '')),
                    'subtitle' => trim((string) ($page['subtitle'] ?? '')),
                    'content' => (string) ($page['content'] ?? ''),
                    'published' => (bool) ($page['published'] ?? true),
                    'seo_title' => trim((string) ($page['seo_title'] ?? '')),
                    'seo_description' => trim((string) ($page['seo_description'] ?? '')),
                ];
            })
            ->values()
            ->all();

        foreach ($defaults as $default) {
            if (!collect($configured)->contains('slug', $default['slug'])) {
                $configured[] = $default;
            }
        }

        return $configured;
    }

    private function isPlatformAdmin(Request $request): bool
    {
        $role = strtolower(str_replace('-', '_', (string) $request->user()?->role));

        return in_array($role, ['admin', 'super_admin'], true);
    }
}
