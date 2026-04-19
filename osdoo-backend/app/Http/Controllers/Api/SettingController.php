<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Restaurant;
use App\Models\Setting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class SettingController extends Controller
{
    private const MENU_TEMPLATES = [
        'modern',
        'minimal',
        'cards',
        'compact',
        'bold',
        'elegant',
        'dark_premium',
        'fast_food',
        'cafe',
        'brand_story',
        'mado',
    ];

    private function restaurantHasColumn(string $column): bool
    {
        return Schema::hasTable('restaurants') && Schema::hasColumn('restaurants', $column);
    }

    private function restaurantValue(?Restaurant $restaurant, string $column, mixed $fallback = null): mixed
    {
        if (!$restaurant || !$this->restaurantHasColumn($column)) {
            return $fallback;
        }

        return $restaurant->{$column} ?? $fallback;
    }

    private function normalizeMenuTemplate(?string $value): string
    {
        $template = strtolower(trim((string) $value));

        if (in_array($template, self::MENU_TEMPLATES, true)) {
            return $template;
        }

        return 'modern';
    }

    private function restaurantFields(?Restaurant $restaurant, ?Setting $settings = null): array
    {
        $template = $this->normalizeMenuTemplate($this->restaurantValue($restaurant, 'menu_template'));

        return [
            'cover_image' => $this->restaurantValue($restaurant, 'cover_image', ''),
            'menu_template' => $template,
            'menu_primary_color' => $this->restaurantValue($restaurant, 'menu_primary_color', '#14B8A6'),
            'menu_accent_color' => $this->restaurantValue($restaurant, 'menu_accent_color', '#F97316'),
            'menu_style' => $this->restaurantValue($restaurant, 'menu_style', 'light'),
            'instagram' => $this->restaurantValue($restaurant, 'instagram', ''),
            'facebook' => $this->restaurantValue($restaurant, 'facebook', ''),
            'tiktok' => $this->restaurantValue($restaurant, 'tiktok', ''),
            'website' => $this->restaurantValue($restaurant, 'website', ''),
            'google_maps_link' => $this->restaurantValue($restaurant, 'google_maps_link', ''),
            'logo_url' => $settings?->logo_url ?? '',
        ];
    }

    private function resolveRestaurant(Request $request): ?Restaurant
    {
        $user = $request->user();

        if (!$user) {
            return null;
        }

        if (!empty($user->restaurant_id)) {
            $restaurant = Restaurant::find($user->restaurant_id);
            if ($restaurant) {
                return $restaurant;
            }
        }

        if (Schema::hasColumn('restaurants', 'owner_id')) {
            $restaurant = Restaurant::where('owner_id', $user->id)->first();
            if ($restaurant) {
                return $restaurant;
            }
        }

        if (Schema::hasColumn('restaurants', 'user_id')) {
            $restaurant = Restaurant::where('user_id', $user->id)->first();
            if ($restaurant) {
                return $restaurant;
            }
        }

        return null;
    }

    private function defaults(?Restaurant $restaurant, ?object $user): array
    {
        $restaurantFields = $this->restaurantFields($restaurant);

        return [
            'name' => $restaurant?->name ?? '',
            'email' => $restaurant?->email ?? ($user->email ?? ''),
            'phone' => $restaurant?->phone ?? '',
            'whatsapp' => $restaurant?->phone ?? '',
            'address' => '',

            'brand_name' => $restaurant?->name ?? '',
            'description' => '',
            'primary_color' => '#0ea5e9',
            'secondary_color' => '#0f172a',
            'logo_url' => '',
            'cover_image' => $restaurantFields['cover_image'],
            'menu_template' => $restaurantFields['menu_template'],
            'menu_primary_color' => $restaurantFields['menu_primary_color'],
            'menu_accent_color' => $restaurantFields['menu_accent_color'],
            'menu_style' => $restaurantFields['menu_style'],
            'instagram' => $restaurantFields['instagram'],
            'facebook' => $restaurantFields['facebook'],
            'tiktok' => $restaurantFields['tiktok'],
            'website' => $restaurantFields['website'],
            'google_maps_link' => $restaurantFields['google_maps_link'],

            'accepts_orders' => true,
            'enable_table_order' => true,
            'enable_pickup' => true,
            'enable_delivery' => true,

            'opening_time' => '08:00',
            'closing_time' => '23:00',
            'use_schedule' => true,

            'min_order' => 0,
            'delivery_fee' => 0,
            'delivery_time' => 30,

            'cash' => true,
            'whish_money' => true,
            'monty_pay' => false,
            'card_ready' => false,
        ];
    }

    public function show(Request $request): JsonResponse
    {
        $user = $request->user();
        $restaurant = $this->resolveRestaurant($request);

        if (!$user || !$restaurant) {
            return response()->json([
                'message' => 'Unauthorized.',
            ], 401);
        }

        $settings = Setting::where('restaurant_id', $restaurant->id)->first();

        if (!$settings) {
            return response()->json($this->defaults($restaurant, $user));
        }

        $restaurantFields = $this->restaurantFields($restaurant, $settings);

        return response()->json([
            'name' => $settings->name ?: ($restaurant->name ?? ''),
            'email' => $settings->email ?: ($restaurant->email ?? ($user->email ?? '')),
            'phone' => $settings->phone ?: ($restaurant->phone ?? ''),
            'whatsapp' => $settings->whatsapp ?: ($restaurant->phone ?? ''),
            'address' => $settings->address ?? '',

            'brand_name' => $settings->brand_name ?: ($restaurant->name ?? ''),
            'description' => $settings->description ?? '',
            'primary_color' => $settings->primary_color ?? '#0ea5e9',
            'secondary_color' => $settings->secondary_color ?? '#0f172a',
            'logo_url' => $settings->logo_url ?? '',
            'cover_image' => $restaurantFields['cover_image'],
            'menu_template' => $restaurantFields['menu_template'],
            'menu_primary_color' => $restaurantFields['menu_primary_color'],
            'menu_accent_color' => $restaurantFields['menu_accent_color'],
            'menu_style' => $restaurantFields['menu_style'],
            'instagram' => $restaurantFields['instagram'],
            'facebook' => $restaurantFields['facebook'],
            'tiktok' => $restaurantFields['tiktok'],
            'website' => $restaurantFields['website'],
            'google_maps_link' => $restaurantFields['google_maps_link'],

            'accepts_orders' => (bool) ($settings->accepts_orders ?? true),
            'enable_table_order' => (bool) ($settings->enable_table_order ?? true),
            'enable_pickup' => (bool) ($settings->enable_pickup ?? true),
            'enable_delivery' => (bool) ($settings->enable_delivery ?? true),

            'opening_time' => $settings->opening_time ? substr((string) $settings->opening_time, 0, 5) : '08:00',
            'closing_time' => $settings->closing_time ? substr((string) $settings->closing_time, 0, 5) : '23:00',
            'use_schedule' => (bool) ($settings->use_schedule ?? true),

            'min_order' => (int) ($settings->min_order ?? 0),
            'delivery_fee' => (int) ($settings->delivery_fee ?? 0),
            'delivery_time' => (int) ($settings->delivery_time ?? 30),

            'cash' => (bool) ($settings->cash ?? true),
            'whish_money' => (bool) ($settings->whish_money ?? true),
            'monty_pay' => (bool) ($settings->monty_pay ?? false),
            'card_ready' => (bool) ($settings->card_ready ?? false),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $restaurant = $this->resolveRestaurant($request);

        if (!$user || !$restaurant) {
            return response()->json([
                'message' => 'Unauthorized.',
            ], 401);
        }

        $validated = $request->validate([
            'name' => ['nullable', 'string', 'max:255'],
            'email' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:255'],
            'whatsapp' => ['nullable', 'string', 'max:255'],
            'address' => ['nullable', 'string'],

            'brand_name' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'primary_color' => ['nullable', 'string', 'max:20'],
            'secondary_color' => ['nullable', 'string', 'max:20'],
            'logo_url' => ['nullable', 'string', 'max:2048'],
            'cover_image' => ['nullable', 'string', 'max:2048'],
            'menu_template' => ['nullable', 'in:' . implode(',', self::MENU_TEMPLATES)],
            'menu_primary_color' => ['nullable', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'menu_accent_color' => ['nullable', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'menu_style' => ['nullable', 'in:light,dark'],
            'instagram' => ['nullable', 'string', 'max:2048'],
            'facebook' => ['nullable', 'string', 'max:2048'],
            'tiktok' => ['nullable', 'string', 'max:2048'],
            'website' => ['nullable', 'string', 'max:2048'],
            'google_maps_link' => ['nullable', 'string', 'max:2048'],

            'accepts_orders' => ['nullable', 'boolean'],
            'enable_table_order' => ['nullable', 'boolean'],
            'enable_pickup' => ['nullable', 'boolean'],
            'enable_delivery' => ['nullable', 'boolean'],

            'opening_time' => ['nullable', 'date_format:H:i'],
            'closing_time' => ['nullable', 'date_format:H:i'],
            'use_schedule' => ['nullable', 'boolean'],

            'min_order' => ['nullable', 'integer', 'min:0'],
            'delivery_fee' => ['nullable', 'integer', 'min:0'],
            'delivery_time' => ['nullable', 'integer', 'min:0'],

            'cash' => ['nullable', 'boolean'],
            'whish_money' => ['nullable', 'boolean'],
            'monty_pay' => ['nullable', 'boolean'],
            'card_ready' => ['nullable', 'boolean'],
        ]);

        $settings = Setting::firstOrNew([
            'restaurant_id' => $restaurant->id,
        ]);

        $settings->restaurant_id = $restaurant->id;

        $settings->name = $validated['name'] ?? ($restaurant->name ?? '');
        $settings->email = $validated['email'] ?? ($restaurant->email ?? ($user->email ?? ''));
        $settings->phone = $validated['phone'] ?? ($restaurant->phone ?? '');
        $settings->whatsapp = $validated['whatsapp'] ?? ($restaurant->phone ?? '');
        $settings->address = $validated['address'] ?? '';

        $settings->brand_name = $validated['brand_name'] ?? ($restaurant->name ?? '');
        $settings->description = $validated['description'] ?? '';
        $settings->primary_color = $validated['primary_color'] ?? '#0ea5e9';
        $settings->secondary_color = $validated['secondary_color'] ?? '#0f172a';
        $settings->logo_url = $validated['logo_url'] ?? '';

        $currentRestaurantFields = $this->restaurantFields($restaurant, $settings);
        $menuTemplate = array_key_exists('menu_template', $validated)
            ? $this->normalizeMenuTemplate($validated['menu_template'])
            : $currentRestaurantFields['menu_template'];

        $restaurantUpdates = [
            'cover_image' => $validated['cover_image'] ?? null,
            'menu_template' => $menuTemplate,
            'menu_primary_color' => $validated['menu_primary_color'] ?? '#14B8A6',
            'menu_accent_color' => $validated['menu_accent_color'] ?? '#F97316',
            'menu_style' => $validated['menu_style'] ?? 'light',
            'instagram' => $validated['instagram'] ?? null,
            'facebook' => $validated['facebook'] ?? null,
            'tiktok' => $validated['tiktok'] ?? null,
            'website' => $validated['website'] ?? null,
            'google_maps_link' => $validated['google_maps_link'] ?? null,
        ];

        foreach ($restaurantUpdates as $column => $value) {
            if ($this->restaurantHasColumn($column)) {
                $restaurant->{$column} = $value;
            }
        }

        $settings->accepts_orders = $validated['accepts_orders'] ?? true;
        $settings->enable_table_order = $validated['enable_table_order'] ?? true;
        $settings->enable_pickup = $validated['enable_pickup'] ?? true;
        $settings->enable_delivery = $validated['enable_delivery'] ?? true;

        $settings->opening_time = $validated['opening_time'] ?? '08:00';
        $settings->closing_time = $validated['closing_time'] ?? '23:00';
        $settings->use_schedule = $validated['use_schedule'] ?? true;

        $settings->min_order = $validated['min_order'] ?? 0;
        $settings->delivery_fee = $validated['delivery_fee'] ?? 0;
        $settings->delivery_time = $validated['delivery_time'] ?? 30;

        $settings->cash = $validated['cash'] ?? true;
        $settings->whish_money = $validated['whish_money'] ?? true;
        $settings->monty_pay = $validated['monty_pay'] ?? false;
        $settings->card_ready = $validated['card_ready'] ?? false;

        $settings->save();
        $restaurant->save();

        $restaurantFields = $this->restaurantFields($restaurant, $settings);

        return response()->json([
            'message' => 'Settings saved successfully.',
            'data' => [
                'name' => $settings->name ?? '',
                'email' => $settings->email ?? '',
                'phone' => $settings->phone ?? '',
                'whatsapp' => $settings->whatsapp ?? '',
                'address' => $settings->address ?? '',

                'brand_name' => $settings->brand_name ?? '',
                'description' => $settings->description ?? '',
                'primary_color' => $settings->primary_color ?? '#0ea5e9',
                'secondary_color' => $settings->secondary_color ?? '#0f172a',
                'logo_url' => $settings->logo_url ?? '',
                'cover_image' => $restaurantFields['cover_image'],
                'menu_template' => $restaurantFields['menu_template'],
                'menu_primary_color' => $restaurantFields['menu_primary_color'],
                'menu_accent_color' => $restaurantFields['menu_accent_color'],
                'menu_style' => $restaurantFields['menu_style'],
                'instagram' => $restaurantFields['instagram'],
                'facebook' => $restaurantFields['facebook'],
                'tiktok' => $restaurantFields['tiktok'],
                'website' => $restaurantFields['website'],
                'google_maps_link' => $restaurantFields['google_maps_link'],

                'accepts_orders' => (bool) $settings->accepts_orders,
                'enable_table_order' => (bool) $settings->enable_table_order,
                'enable_pickup' => (bool) $settings->enable_pickup,
                'enable_delivery' => (bool) $settings->enable_delivery,

                'opening_time' => $settings->opening_time ? substr((string) $settings->opening_time, 0, 5) : '08:00',
                'closing_time' => $settings->closing_time ? substr((string) $settings->closing_time, 0, 5) : '23:00',
                'use_schedule' => (bool) $settings->use_schedule,

                'min_order' => (int) $settings->min_order,
                'delivery_fee' => (int) $settings->delivery_fee,
                'delivery_time' => (int) $settings->delivery_time,

                'cash' => (bool) $settings->cash,
                'whish_money' => (bool) $settings->whish_money,
                'monty_pay' => (bool) $settings->monty_pay,
                'card_ready' => (bool) $settings->card_ready,
            ],
        ]);
    }
}
