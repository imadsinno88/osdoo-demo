<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PlatformSetting;
use Illuminate\Http\Request;

class PlatformSettingController extends Controller
{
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
        ]);

        $settings = PlatformSetting::current();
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
        return [
            'platform_name' => $settings->platform_name ?: 'Osdoo',
            'platform_logo' => $settings->platform_logo,
            'platform_favicon' => $settings->platform_favicon,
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
        ];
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
