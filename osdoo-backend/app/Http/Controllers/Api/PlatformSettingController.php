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
            'support_email' => ['nullable', 'email', 'max:255'],
            'support_phone' => ['nullable', 'string', 'max:255'],
            'facebook_url' => ['nullable', 'url', 'max:2048'],
            'instagram_url' => ['nullable', 'url', 'max:2048'],
            'whatsapp_url' => ['nullable', 'url', 'max:2048'],
            'x_url' => ['nullable', 'url', 'max:2048'],
            'linkedin_url' => ['nullable', 'url', 'max:2048'],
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
            'support_email' => $settings->support_email,
            'support_phone' => $settings->support_phone,
            'facebook_url' => $settings->facebook_url,
            'instagram_url' => $settings->instagram_url,
            'whatsapp_url' => $settings->whatsapp_url,
            'x_url' => $settings->x_url,
            'linkedin_url' => $settings->linkedin_url,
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
        ];
    }

    private function isPlatformAdmin(Request $request): bool
    {
        $role = strtolower(str_replace('-', '_', (string) $request->user()?->role));

        return in_array($role, ['admin', 'super_admin'], true);
    }
}
