<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Restaurant;
use App\Models\Setting;
use App\Models\SystemSetting;
use App\Services\DriverAssignmentService;
use App\Support\PublicMediaStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rule;

class SettingController extends Controller
{
    /** Values for `restaurants.store_type` when `business_mode` is `store`. */
    private const STORE_TYPES = [
        'electronics',
        'gifts',
        'flowers',
        'fashion',
        'beauty',
        'toys',
        'pharmacy',
        'home',
        'other',
    ];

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

    private function settingsHasColumn(string $column): bool
    {
        return Schema::hasTable('settings') && Schema::hasColumn('settings', $column);
    }

    private function normalizeCurrencyCode(?string $value, ?string $fallback = null): string
    {
        $normalized = strtoupper(trim((string) $value));

        if ($normalized !== '') {
            return $normalized;
        }

        $fallbackNormalized = strtoupper(trim((string) ($fallback ?? 'USD')));

        return $fallbackNormalized !== '' ? $fallbackNormalized : 'USD';
    }

    private function systemCurrencyCode(): string
    {
        $value = null;

        try {
            $value = SystemSetting::query()->value('currency');
        } catch (\Throwable $error) {
            $value = null;
        }

        return $this->normalizeCurrencyCode($value, 'USD');
    }

    private function resolvePrimaryCurrencyCode(?Setting $settings = null): string
    {
        return $this->normalizeCurrencyCode(
            $settings?->base_currency ?: $settings?->currency,
            $this->systemCurrencyCode()
        );
    }

    private function resolveSecondaryCurrencyCode(?Setting $settings = null, ?string $baseCurrency = null): string
    {
        $base = $this->normalizeCurrencyCode($baseCurrency, $this->resolvePrimaryCurrencyCode($settings));
        $secondary = $this->normalizeCurrencyCode(
            $settings?->secondary_currency,
            $base === 'USD' ? 'LBP' : 'USD'
        );

        return $secondary === $base
            ? ($base === 'USD' ? 'LBP' : 'USD')
            : $secondary;
    }

    /**
     * Read a nullable float from settings, defaulting when the value is
     * null (new row or cleared field). Safe before migrations.
     */
    private function readOptionalSettingsFloatColumn(Setting $settings, string $column, mixed $defaultWhenNull): mixed
    {
        if (! $this->settingsHasColumn($column)) {
            return $defaultWhenNull;
        }
        $v = $settings->{$column};
        if ($v === null) {
            return $defaultWhenNull;
        }

        return (float) $v;
    }

    /**
     * Optional float on the restaurant row (e.g. store coordinates).
     */
    private function readOptionalRestaurantFloatColumn(?Restaurant $restaurant, string $column, mixed $defaultWhenNull = null): mixed
    {
        if (! $this->restaurantHasColumn($column) || ! $restaurant) {
            return $defaultWhenNull;
        }
        $v = $restaurant->{$column};
        if ($v === null) {
            return $defaultWhenNull;
        }
        if ($v === '') {
            return $defaultWhenNull;
        }

        return (float) $v;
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
        $coverImage = $this->restaurantValue($restaurant, 'cover_image', '');
        $logoValue = $settings?->logo_url ?? '';

        return [
            'cover_image' => $coverImage,
            'cover_image_url' => $this->resolveImageUrl($coverImage),
            'menu_template' => $template,
            'menu_primary_color' => $this->restaurantValue($restaurant, 'menu_primary_color', '#14B8A6'),
            'menu_accent_color' => $this->restaurantValue($restaurant, 'menu_accent_color', '#F97316'),
            'menu_style' => $this->restaurantValue($restaurant, 'menu_style', 'light'),
            'instagram' => $this->restaurantValue($restaurant, 'instagram', ''),
            'facebook' => $this->restaurantValue($restaurant, 'facebook', ''),
            'tiktok' => $this->restaurantValue($restaurant, 'tiktok', ''),
            'website' => $this->restaurantValue($restaurant, 'website', ''),
            'google_maps_link' => $this->restaurantValue($restaurant, 'google_maps_link', ''),
            'store_lat' => $this->readOptionalRestaurantFloatColumn($restaurant, 'store_lat', null),
            'store_lng' => $this->readOptionalRestaurantFloatColumn($restaurant, 'store_lng', null),
            'enable_map_picker' => (bool) ($settings?->enable_map_picker ?? false),
            'google_maps_api_key' => (string) ($settings?->google_maps_api_key ?? ''),
            'logo_url' => $logoValue,
            'logo_url_resolved' => $this->resolveImageUrl($logoValue),
        ];
    }

    private function resolveRestaurant(Request $request): ?Restaurant
    {
        $user = $request->user();

        if (!$user) {
            return null;
        }

        if (strtolower((string) $user->role) === 'driver') {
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
        $storeTypeFields = $this->readStoreTypeFieldsForResponse($restaurant);
        $baseCurrency = $this->resolvePrimaryCurrencyCode();
        $secondaryCurrency = $this->resolveSecondaryCurrencyCode(null, $baseCurrency);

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
            'cover_image_url' => $restaurantFields['cover_image_url'],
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
            'store_lat' => $restaurantFields['store_lat'],
            'store_lng' => $restaurantFields['store_lng'],
            'enable_map_picker' => (bool) ($restaurantFields['enable_map_picker'] ?? false),
            'google_maps_api_key' => (string) ($restaurantFields['google_maps_api_key'] ?? ''),

            'accepts_orders' => true,
            'enable_table_order' => true,
            'enable_pickup' => true,
            'enable_delivery' => true,

            'opening_time' => '08:00',
            'closing_time' => '23:00',
            'use_schedule' => true,

            'min_order' => 0,
            'delivery_fee' => 0,
            'delivery_price_per_km' => 1.0,
            'minimum_delivery_fee' => 0.0,
            'max_delivery_distance_km' => null,
            'delivery_time' => 30,
            'enable_vat' => false,
            'vat_percentage' => 0,
            'vat_label' => 'VAT',
            'vat_included_in_prices' => false,

            'cash' => true,
            'whish_money' => true,
            'monty_pay' => false,
            'card_ready' => false,

            // Currency System — Phase C1 (Foundation).
            // Returned so the frontend can render defaults for a restaurant
            // that has never opened the settings panel yet. No price,
            // order, or payment logic reads these values in this phase.
            'base_currency' => $baseCurrency,
            'secondary_currency' => $secondaryCurrency,
            'show_secondary_currency' => false,
            'exchange_rate' => null,

            // POS Settings — receipt & print preferences (defaults).
            // Consumed only by the POS receipt modal on the frontend.
            'receipt_width' => '80',
            'show_receipt_logo' => true,
            'auto_print_receipt' => false,

            // Business Mode — foundation default. Every pre-existing
            // restaurant row without this column (or newly created rows
            // that haven't visited the settings page yet) is treated as
            // a traditional food restaurant.
            'business_mode' => $this->normalizeBusinessMode(
                $this->restaurantValue($restaurant, 'business_mode', 'food')
            ),
            'store_type' => $storeTypeFields['store_type'],
            'store_type_custom' => $storeTypeFields['store_type_custom'],

            // Simple circular service areas (JSON). Empty = use distance rules only in checkout.
            'delivery_zones' => [],

            'auto_assign_delivery_orders' => false,
            'manual_assign_delivery_orders' => true,

            'driver_earning_mode' => 'fixed',
            'driver_fixed_earning' => 0,
            'driver_earning_percentage' => 0,
        ];
    }

    /**
     * Canonical storage: restaurant, grocery, store, hybrid. Legacy `food`
     * is normalized to `restaurant`. Unknown values default to `restaurant`.
     */
    private function normalizeBusinessMode(mixed $value): string
    {
        $normalized = strtolower(trim((string) ($value ?? '')));
        if ($normalized === 'food' || $normalized === 'restaurant') {
            return 'restaurant';
        }
        if (in_array($normalized, ['grocery', 'store', 'hybrid'], true)) {
            return $normalized;
        }

        return 'restaurant';
    }

    /**
     * @return array{store_type: ?string, store_type_custom: ?string}
     */
    private function readStoreTypeFieldsForResponse(?Restaurant $restaurant): array
    {
        if (! $restaurant || ! $this->restaurantHasColumn('store_type')) {
            return ['store_type' => null, 'store_type_custom' => null];
        }

        $raw = $this->restaurantValue($restaurant, 'store_type', null);
        $st = $raw !== null && $raw !== '' ? strtolower(trim((string) $raw)) : null;
        if ($st !== null && ! in_array($st, self::STORE_TYPES, true)) {
            $st = null;
        }

        $custom = null;
        if ($st === 'other' && $this->restaurantHasColumn('store_type_custom')) {
            $custom = $this->nullableTrim($restaurant->getAttribute('store_type_custom') ?? null);
        }

        return [
            'store_type' => $st,
            'store_type_custom' => $st === 'other' ? $custom : null,
        ];
    }

    /**
     * Normalize a submitted receipt width value. The POS receipt modal
     * only ships two CSS classes (`receipt-58`, `receipt-80`), so any
     * unknown / empty input silently falls back to the 80mm default.
     */
    private function normalizeReceiptWidth(mixed $value): string
    {
        $candidate = trim((string) ($value ?? ''));
        return $candidate === '58' ? '58' : '80';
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
        $storeTypeFields = $this->readStoreTypeFieldsForResponse($restaurant);
        $baseCurrency = $this->resolvePrimaryCurrencyCode($settings);
        $secondaryCurrency = $this->resolveSecondaryCurrencyCode($settings, $baseCurrency);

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
            'logo_url' => $this->resolveImageUrl($settings->logo_url) ?? '',
            'cover_image' => $restaurantFields['cover_image'],
            'cover_image_url' => $restaurantFields['cover_image_url'],
            'menu_template' => $restaurantFields['menu_template'],
            'menu_primary_color' => $restaurantFields['menu_primary_color'],
            'menu_accent_color' => $restaurantFields['menu_accent_color'],
            'menu_style' => $restaurantFields['menu_style'],
            'instagram' => $restaurantFields['instagram'],
            'facebook' => $restaurantFields['facebook'],
            'tiktok' => $restaurantFields['tiktok'],
            'website' => $restaurantFields['website'],
            'google_maps_link' => $restaurantFields['google_maps_link'],
            'store_lat' => $restaurantFields['store_lat'],
            'store_lng' => $restaurantFields['store_lng'],
            'enable_map_picker' => (bool) ($restaurantFields['enable_map_picker'] ?? false),
            'google_maps_api_key' => (string) ($restaurantFields['google_maps_api_key'] ?? ''),

            'accepts_orders' => (bool) ($settings->accepts_orders ?? true),
            'enable_table_order' => (bool) ($settings->enable_table_order ?? true),
            'enable_pickup' => (bool) ($settings->enable_pickup ?? true),
            'enable_delivery' => (bool) ($settings->enable_delivery ?? true),

            'opening_time' => $settings->opening_time ? substr((string) $settings->opening_time, 0, 5) : '08:00',
            'closing_time' => $settings->closing_time ? substr((string) $settings->closing_time, 0, 5) : '23:00',
            'use_schedule' => (bool) ($settings->use_schedule ?? true),

            'min_order' => (int) ($settings->min_order ?? 0),
            'delivery_fee' => (int) ($settings->delivery_fee ?? 0),
            'delivery_price_per_km' => $this->readOptionalSettingsFloatColumn($settings, 'delivery_price_per_km', 1.0),
            'minimum_delivery_fee' => $this->readOptionalSettingsFloatColumn($settings, 'minimum_delivery_fee', 0.0),
            'max_delivery_distance_km' => $this->readOptionalSettingsFloatColumn($settings, 'max_delivery_distance_km', null),
            'delivery_time' => (int) ($settings->delivery_time ?? 30),
            'enable_vat' => (bool) ($settings->enable_vat ?? false),
            'vat_percentage' => (float) ($settings->vat_percentage ?? 0),
            'vat_label' => (string) ($settings->vat_label ?? 'VAT'),
            'vat_included_in_prices' => (bool) ($settings->vat_included_in_prices ?? false),

            'delivery_zones' => $this->readDeliveryZonesForResponse($settings),

            'cash' => (bool) ($settings->cash ?? true),
            'whish_money' => (bool) ($settings->whish_money ?? true),
            'monty_pay' => (bool) ($settings->monty_pay ?? false),
            'card_ready' => (bool) ($settings->card_ready ?? false),

            // Currency System — Phase C1 (Foundation). Additive read-back.
            'base_currency' => $baseCurrency,
            'secondary_currency' => $secondaryCurrency,
            'show_secondary_currency' => (bool) ($settings->show_secondary_currency ?? false),
            'exchange_rate' => $settings->exchange_rate !== null
                ? (float) $settings->exchange_rate
                : null,

            // POS Settings — receipt & print preferences (additive read-back).
            'receipt_width' => $this->normalizeReceiptWidth($settings->receipt_width ?? '80'),
            'show_receipt_logo' => (bool) ($settings->show_receipt_logo ?? true),
            'auto_print_receipt' => (bool) ($settings->auto_print_receipt ?? false),

            // Business Mode — additive read-back.
            'business_mode' => $this->normalizeBusinessMode(
                $this->restaurantValue($restaurant, 'business_mode', 'food')
            ),
            'store_type' => $storeTypeFields['store_type'],
            'store_type_custom' => $storeTypeFields['store_type_custom'],

            'auto_assign_delivery_orders' => $this->settingsHasColumn('auto_assign_delivery_orders')
                ? (bool) ($settings->auto_assign_delivery_orders ?? false)
                : false,
            'manual_assign_delivery_orders' => $this->settingsHasColumn('manual_assign_delivery_orders')
                ? (bool) ($settings->manual_assign_delivery_orders ?? true)
                : true,

            'driver_earning_mode' => $this->settingsHasColumn('driver_earning_mode')
                ? (string) ($settings->driver_earning_mode ?? 'fixed')
                : 'fixed',
            'driver_fixed_earning' => $this->settingsHasColumn('driver_fixed_earning')
                ? (float) ($settings->driver_fixed_earning ?? 0)
                : 0.0,
            'driver_earning_percentage' => $this->settingsHasColumn('driver_earning_percentage')
                ? (float) ($settings->driver_earning_percentage ?? 0)
                : 0.0,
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
            'store_lat' => ['nullable', 'numeric', 'between:-90,90'],
            'store_lng' => ['nullable', 'numeric', 'between:-180,180'],
            'enable_map_picker' => ['nullable', 'boolean'],
            'google_maps_api_key' => ['nullable', 'string', 'max:2048'],

            'accepts_orders' => ['nullable', 'boolean'],
            'enable_table_order' => ['nullable', 'boolean'],
            'enable_pickup' => ['nullable', 'boolean'],
            'enable_delivery' => ['nullable', 'boolean'],

            'opening_time' => ['nullable', 'date_format:H:i'],
            'closing_time' => ['nullable', 'date_format:H:i'],
            'use_schedule' => ['nullable', 'boolean'],

            'min_order' => ['nullable', 'integer', 'min:0'],
            'delivery_fee' => ['nullable', 'integer', 'min:0'],
            'delivery_price_per_km' => ['nullable', 'numeric', 'min:0'],
            'minimum_delivery_fee' => ['nullable', 'numeric', 'min:0'],
            'max_delivery_distance_km' => ['nullable', 'numeric', 'min:0'],
            'delivery_time' => ['nullable', 'integer', 'min:0'],
            'enable_vat' => ['nullable', 'boolean'],
            'vat_percentage' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'vat_label' => ['nullable', 'string', 'max:120'],
            'vat_included_in_prices' => ['nullable', 'boolean'],

            'delivery_zones' => ['nullable', 'array'],

            'cash' => ['nullable', 'boolean'],
            'whish_money' => ['nullable', 'boolean'],
            'monty_pay' => ['nullable', 'boolean'],
            'card_ready' => ['nullable', 'boolean'],

            // Currency System — Phase C1 (Foundation). All nullable so
            // the legacy SettingsPage that doesn't send these keys keeps
            // working untouched; missing keys preserve existing values
            // below instead of overwriting them with defaults.
            'base_currency' => ['nullable', 'string', 'in:USD,LBP'],
            'secondary_currency' => ['nullable', 'string', 'in:USD,LBP'],
            'show_secondary_currency' => ['nullable', 'boolean'],
            'exchange_rate' => ['nullable', 'numeric', 'min:0'],

            // POS Settings — receipt & print preferences.
            // All nullable so every existing callsite that doesn't send
            // them (legacy SettingsPage, Currency page, etc.) keeps
            // working untouched. Missing keys preserve existing values
            // rather than overwriting them with defaults.
            'receipt_width' => ['nullable', 'string', 'in:58,80'],
            'show_receipt_logo' => ['nullable', 'boolean'],
            'auto_print_receipt' => ['nullable', 'boolean'],

            // Business Mode — additive write. Nullable so any legacy
            // caller that doesn't send this key keeps working untouched;
            // missing keys preserve whatever is already stored on the
            // restaurant row rather than overwriting it.
            'business_mode' => ['nullable', 'string', 'in:food,restaurant,grocery,store,hybrid'],
            'store_type' => ['nullable', 'string', Rule::in(self::STORE_TYPES)],
            'store_type_custom' => [
                'nullable', 'string', 'max:200',
                Rule::requiredIf(function () use ($request, $restaurant) {
                    if (! $restaurant) {
                        return false;
                    }
                    $mode = $this->normalizeBusinessMode(
                        $request->input('business_mode', $restaurant->business_mode ?? 'food')
                    );
                    if ($mode !== 'store') {
                        return false;
                    }

                    return $request->input('store_type') === 'other';
                }),
            ],

            'auto_assign_delivery_orders' => ['nullable', 'boolean'],
            'manual_assign_delivery_orders' => ['nullable', 'boolean'],

            'driver_earning_mode' => ['nullable', 'string', 'in:fixed,percentage'],
            'driver_fixed_earning' => ['nullable', 'numeric', 'min:0'],
            'driver_earning_percentage' => ['nullable', 'numeric', 'min:0', 'max:100'],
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

        $restaurantIdentityUpdates = [
            'email' => $this->nullableTrim($settings->email),
            'phone' => $this->nullableTrim($settings->phone),
        ];

        $restaurantName = trim((string) $settings->name);
        if ($restaurantName !== '') {
            $restaurantIdentityUpdates['name'] = $restaurantName;
        }

        foreach ($restaurantIdentityUpdates as $column => $value) {
            if ($this->restaurantHasColumn($column)) {
                $restaurant->{$column} = $value;
            }
        }

        $settings->brand_name = $validated['brand_name'] ?? ($restaurant->name ?? '');
        $settings->description = $validated['description'] ?? '';
        $settings->primary_color = $validated['primary_color'] ?? '#0ea5e9';
        $settings->secondary_color = $validated['secondary_color'] ?? '#0f172a';
        $settings->logo_url = app(PublicMediaStorage::class)->normalizeForDatabase($validated['logo_url'] ?? '');

        $currentRestaurantFields = $this->restaurantFields($restaurant, $settings);
        $menuTemplate = array_key_exists('menu_template', $validated)
            ? $this->normalizeMenuTemplate($validated['menu_template'])
            : $currentRestaurantFields['menu_template'];

        $restaurantUpdates = [
            'cover_image' => array_key_exists('cover_image', $validated)
                ? (app(PublicMediaStorage::class)->normalizeForDatabase($validated['cover_image']) ?: null)
                : null,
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

        if (array_key_exists('store_lat', $validated)) {
            $v = $validated['store_lat'];
            $restaurantUpdates['store_lat'] = $v === null || $v === '' ? null : (float) $v;
        }
        if (array_key_exists('store_lng', $validated)) {
            $v = $validated['store_lng'];
            $restaurantUpdates['store_lng'] = $v === null || $v === '' ? null : (float) $v;
        }

        if ($this->settingsHasColumn('enable_map_picker')) {
            if (array_key_exists('enable_map_picker', $validated)) {
                $settings->enable_map_picker = (bool) $validated['enable_map_picker'];
            } elseif ($settings->enable_map_picker === null) {
                $settings->enable_map_picker = false;
            }
        }
        if ($this->settingsHasColumn('google_maps_api_key')) {
            if (array_key_exists('google_maps_api_key', $validated)) {
                $settings->google_maps_api_key = trim((string) ($validated['google_maps_api_key'] ?? ''));
            } elseif ($settings->google_maps_api_key === null) {
                $settings->google_maps_api_key = '';
            }
        }

        foreach ($restaurantUpdates as $column => $value) {
            if ($this->restaurantHasColumn($column)) {
                $restaurant->{$column} = $value;
            }
        }

        // Business Mode — only update when the caller explicitly provided
        // a value. Missing keys preserve whatever is already stored, so
        // legacy SettingsPage / Currency / POS saves (which never send
        // this key) behave exactly as before.
        if (array_key_exists('business_mode', $validated) && $validated['business_mode'] !== null) {
            if ($this->restaurantHasColumn('business_mode')) {
                $restaurant->business_mode = $this->normalizeBusinessMode($validated['business_mode']);
            }
        }

        if ($this->restaurantHasColumn('store_type')) {
            $mode = $this->normalizeBusinessMode($restaurant->business_mode ?? 'food');
            if ($mode !== 'store') {
                $restaurant->store_type = null;
                if ($this->restaurantHasColumn('store_type_custom')) {
                    $restaurant->store_type_custom = null;
                }
            } else {
                if (array_key_exists('store_type', $validated)) {
                    $v = $validated['store_type'];
                    if ($v === null || $v === '') {
                        $restaurant->store_type = null;
                    } else {
                        $st = strtolower(trim((string) $v));
                        $restaurant->store_type = in_array($st, self::STORE_TYPES, true) ? $st : null;
                    }
                }
                if (array_key_exists('store_type_custom', $validated) && $this->restaurantHasColumn('store_type_custom')) {
                    $restaurant->store_type_custom = $this->nullableTrim($validated['store_type_custom']);
                }
                if (($restaurant->store_type ?? '') !== 'other' && $this->restaurantHasColumn('store_type_custom')) {
                    $restaurant->store_type_custom = null;
                }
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
        if ($this->settingsHasColumn('delivery_price_per_km')) {
            if ($request->has('delivery_price_per_km')) {
                $v = $request->input('delivery_price_per_km');
                $settings->delivery_price_per_km = $v === null || $v === '' ? null : (float) $v;
            } elseif (! $settings->exists) {
                $settings->delivery_price_per_km = 1.0;
            }
        }
        if ($this->settingsHasColumn('minimum_delivery_fee')) {
            if ($request->has('minimum_delivery_fee')) {
                $v = $request->input('minimum_delivery_fee');
                $settings->minimum_delivery_fee = $v === null || $v === '' ? null : (float) $v;
            } elseif (! $settings->exists) {
                $settings->minimum_delivery_fee = 0.0;
            }
        }
        if ($this->settingsHasColumn('max_delivery_distance_km')) {
            if ($request->has('max_delivery_distance_km')) {
                $v = $request->input('max_delivery_distance_km');
                $settings->max_delivery_distance_km = $v === null || $v === '' ? null : (float) $v;
            } elseif (! $settings->exists) {
                $settings->max_delivery_distance_km = null;
            }
        }
        $settings->delivery_time = $validated['delivery_time'] ?? 30;
        if (array_key_exists('enable_vat', $validated)) {
            $settings->enable_vat = (bool) $validated['enable_vat'];
        } elseif ($settings->enable_vat === null) {
            $settings->enable_vat = false;
        }
        if (array_key_exists('vat_percentage', $validated)) {
            $settings->vat_percentage = round(max(0, min(100, (float) $validated['vat_percentage'])), 4);
        } elseif ($settings->vat_percentage === null) {
            $settings->vat_percentage = 0;
        }
        if (array_key_exists('vat_label', $validated)) {
            $settings->vat_label = trim((string) ($validated['vat_label'] ?? 'VAT'));
        } elseif ($settings->vat_label === null || trim((string) $settings->vat_label) === '') {
            $settings->vat_label = 'VAT';
        }
        if (array_key_exists('vat_included_in_prices', $validated)) {
            $settings->vat_included_in_prices = (bool) $validated['vat_included_in_prices'];
        } elseif ($settings->vat_included_in_prices === null) {
            $settings->vat_included_in_prices = false;
        }

        $settings->cash = $validated['cash'] ?? true;
        $settings->whish_money = $validated['whish_money'] ?? true;
        $settings->monty_pay = $validated['monty_pay'] ?? false;
        $settings->card_ready = $validated['card_ready'] ?? false;

        // Currency System — Phase C1 (Foundation).
        // Each field is only updated when the request explicitly provided
        // it. Missing keys preserve whatever was already stored. This
        // keeps the legacy SettingsPage (which never sends these keys)
        // fully compatible: saving from it does NOT reset currency
        // configuration to defaults.
        if (array_key_exists('base_currency', $validated) && $validated['base_currency'] !== null) {
            $settings->base_currency = $this->normalizeCurrencyCode($validated['base_currency'], $this->systemCurrencyCode());
            if ($this->settingsHasColumn('currency')) {
                $settings->currency = $settings->base_currency;
            }
        } elseif (empty($settings->base_currency)) {
            $settings->base_currency = $this->resolvePrimaryCurrencyCode($settings);
            if ($this->settingsHasColumn('currency')) {
                $settings->currency = $settings->base_currency;
            }
        } elseif ($this->settingsHasColumn('currency') && empty($settings->currency)) {
            $settings->currency = $this->normalizeCurrencyCode($settings->base_currency, $this->systemCurrencyCode());
        }

        if (array_key_exists('secondary_currency', $validated) && $validated['secondary_currency'] !== null) {
            $settings->secondary_currency = $this->normalizeCurrencyCode(
                $validated['secondary_currency'],
                $this->resolveSecondaryCurrencyCode($settings, $settings->base_currency)
            );
        } elseif (empty($settings->secondary_currency)) {
            $settings->secondary_currency = $this->resolveSecondaryCurrencyCode($settings, $settings->base_currency);
        }

        if ($settings->secondary_currency === $settings->base_currency) {
            $settings->secondary_currency = $this->resolveSecondaryCurrencyCode($settings, $settings->base_currency);
        }

        if (array_key_exists('show_secondary_currency', $validated) && $validated['show_secondary_currency'] !== null) {
            $settings->show_secondary_currency = (bool) $validated['show_secondary_currency'];
        } elseif ($settings->show_secondary_currency === null) {
            $settings->show_secondary_currency = false;
        }

        if (array_key_exists('exchange_rate', $validated)) {
            $settings->exchange_rate = $validated['exchange_rate']; // may be null
        }

        // POS Settings — receipt & print preferences.
        // Same merge semantics as the currency block above: only update
        // a field when the request explicitly provided a non-null value,
        // otherwise preserve whatever is already stored. This keeps the
        // legacy SettingsPage and Currency page saves fully compatible.
        if (array_key_exists('receipt_width', $validated) && $validated['receipt_width'] !== null) {
            $settings->receipt_width = $this->normalizeReceiptWidth($validated['receipt_width']);
        } elseif (empty($settings->receipt_width)) {
            $settings->receipt_width = '80';
        }

        if (array_key_exists('show_receipt_logo', $validated) && $validated['show_receipt_logo'] !== null) {
            $settings->show_receipt_logo = (bool) $validated['show_receipt_logo'];
        } elseif ($settings->show_receipt_logo === null) {
            $settings->show_receipt_logo = true;
        }

        if (array_key_exists('auto_print_receipt', $validated) && $validated['auto_print_receipt'] !== null) {
            $settings->auto_print_receipt = (bool) $validated['auto_print_receipt'];
        } elseif ($settings->auto_print_receipt === null) {
            $settings->auto_print_receipt = false;
        }

        if ($this->settingsHasColumn('delivery_zones') && $request->has('delivery_zones')) {
            $settings->delivery_zones = $this->normalizeDeliveryZonesInput($request->input('delivery_zones'));
        }

        if (
            $this->settingsHasColumn('auto_assign_delivery_orders')
            && $this->settingsHasColumn('manual_assign_delivery_orders')
            && ($request->has('auto_assign_delivery_orders') || $request->has('manual_assign_delivery_orders'))
        ) {
            $auto = $request->has('auto_assign_delivery_orders')
                ? $request->boolean('auto_assign_delivery_orders')
                : false;
            $manual = $request->has('manual_assign_delivery_orders')
                ? $request->boolean('manual_assign_delivery_orders')
                : false;
            if ($auto) {
                $flags = app(DriverAssignmentService::class)->normalizeAssignmentFlags(true, false);
            } elseif ($manual) {
                $flags = app(DriverAssignmentService::class)->normalizeAssignmentFlags(false, true);
            } else {
                $flags = app(DriverAssignmentService::class)->normalizeAssignmentFlags(false, true);
            }
            $settings->auto_assign_delivery_orders = $flags['auto_assign_delivery_orders'];
            $settings->manual_assign_delivery_orders = $flags['manual_assign_delivery_orders'];
        }

        if ($this->settingsHasColumn('driver_earning_mode') && $request->has('driver_earning_mode')) {
            $m = strtolower(trim((string) $request->input('driver_earning_mode')));
            $settings->driver_earning_mode = $m === 'percentage' ? 'percentage' : 'fixed';
        }
        if ($this->settingsHasColumn('driver_fixed_earning') && $request->has('driver_fixed_earning')) {
            $v = $request->input('driver_fixed_earning');
            $settings->driver_fixed_earning = $v === null || $v === '' ? 0.0 : (float) $v;
        }
        if ($this->settingsHasColumn('driver_earning_percentage') && $request->has('driver_earning_percentage')) {
            $v = $request->input('driver_earning_percentage');
            $settings->driver_earning_percentage = $v === null || $v === '' ? 0.0 : (float) $v;
        }

        $settings->save();
        $restaurant->save();
        $restaurant->refresh();

        $restaurantFields = $this->restaurantFields($restaurant, $settings);
        $storeTypeFields = $this->readStoreTypeFieldsForResponse($restaurant);
        $baseCurrency = $this->resolvePrimaryCurrencyCode($settings);
        $secondaryCurrency = $this->resolveSecondaryCurrencyCode($settings, $baseCurrency);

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
                'logo_url' => $this->resolveImageUrl($settings->logo_url) ?? '',
                'cover_image' => $restaurantFields['cover_image'],
                'cover_image_url' => $restaurantFields['cover_image_url'],
                'menu_template' => $restaurantFields['menu_template'],
                'menu_primary_color' => $restaurantFields['menu_primary_color'],
                'menu_accent_color' => $restaurantFields['menu_accent_color'],
                'menu_style' => $restaurantFields['menu_style'],
                'instagram' => $restaurantFields['instagram'],
                'facebook' => $restaurantFields['facebook'],
                'tiktok' => $restaurantFields['tiktok'],
                'website' => $restaurantFields['website'],
                'google_maps_link' => $restaurantFields['google_maps_link'],
                'store_lat' => $restaurantFields['store_lat'],
                'store_lng' => $restaurantFields['store_lng'],
                'enable_map_picker' => (bool) ($restaurantFields['enable_map_picker'] ?? false),
                'google_maps_api_key' => (string) ($restaurantFields['google_maps_api_key'] ?? ''),

                'accepts_orders' => (bool) $settings->accepts_orders,
                'enable_table_order' => (bool) $settings->enable_table_order,
                'enable_pickup' => (bool) $settings->enable_pickup,
                'enable_delivery' => (bool) $settings->enable_delivery,

                'opening_time' => $settings->opening_time ? substr((string) $settings->opening_time, 0, 5) : '08:00',
                'closing_time' => $settings->closing_time ? substr((string) $settings->closing_time, 0, 5) : '23:00',
                'use_schedule' => (bool) $settings->use_schedule,

                'min_order' => (int) $settings->min_order,
                'delivery_fee' => (int) $settings->delivery_fee,
                'delivery_price_per_km' => $this->readOptionalSettingsFloatColumn($settings, 'delivery_price_per_km', 1.0),
                'minimum_delivery_fee' => $this->readOptionalSettingsFloatColumn($settings, 'minimum_delivery_fee', 0.0),
                'max_delivery_distance_km' => $this->readOptionalSettingsFloatColumn($settings, 'max_delivery_distance_km', null),
                'delivery_time' => (int) $settings->delivery_time,
                'enable_vat' => (bool) ($settings->enable_vat ?? false),
                'vat_percentage' => (float) ($settings->vat_percentage ?? 0),
                'vat_label' => (string) ($settings->vat_label ?? 'VAT'),
                'vat_included_in_prices' => (bool) ($settings->vat_included_in_prices ?? false),

                'delivery_zones' => $this->readDeliveryZonesForResponse($settings),

                'cash' => (bool) $settings->cash,
                'whish_money' => (bool) $settings->whish_money,
                'monty_pay' => (bool) $settings->monty_pay,
                'card_ready' => (bool) $settings->card_ready,

                // Currency System — Phase C1 (Foundation). Additive echo.
                'base_currency' => $baseCurrency,
                'secondary_currency' => $secondaryCurrency,
                'show_secondary_currency' => (bool) ($settings->show_secondary_currency ?? false),
                'exchange_rate' => $settings->exchange_rate !== null
                    ? (float) $settings->exchange_rate
                    : null,

                // POS Settings — receipt & print preferences (additive echo).
                'receipt_width' => $this->normalizeReceiptWidth($settings->receipt_width ?? '80'),
                'show_receipt_logo' => (bool) ($settings->show_receipt_logo ?? true),
                'auto_print_receipt' => (bool) ($settings->auto_print_receipt ?? false),

                // Business Mode — additive echo.
                'business_mode' => $this->normalizeBusinessMode(
                    $this->restaurantValue($restaurant, 'business_mode', 'food')
                ),
                'store_type' => $storeTypeFields['store_type'],
                'store_type_custom' => $storeTypeFields['store_type_custom'],

                'auto_assign_delivery_orders' => $this->settingsHasColumn('auto_assign_delivery_orders')
                    ? (bool) $settings->auto_assign_delivery_orders
                    : false,
                'manual_assign_delivery_orders' => $this->settingsHasColumn('manual_assign_delivery_orders')
                    ? (bool) $settings->manual_assign_delivery_orders
                    : true,

                'driver_earning_mode' => $this->settingsHasColumn('driver_earning_mode')
                    ? (string) ($settings->driver_earning_mode ?? 'fixed')
                    : 'fixed',
                'driver_fixed_earning' => $this->settingsHasColumn('driver_fixed_earning')
                    ? (float) ($settings->driver_fixed_earning ?? 0)
                    : 0.0,
                'driver_earning_percentage' => $this->settingsHasColumn('driver_earning_percentage')
                    ? (float) ($settings->driver_earning_percentage ?? 0)
                    : 0.0,
            ],
            'restaurant' => $this->restaurantIdentity($restaurant, $settings),
        ]);
    }

    private function restaurantIdentity(Restaurant $restaurant, Setting $settings): array
    {
        $stf = $this->readStoreTypeFieldsForResponse($restaurant);

        return [
            'id' => $restaurant->id,
            'name' => $restaurant->name,
            'slug' => $restaurant->slug,
            'email' => $restaurant->email,
            'phone' => $restaurant->phone,
            'logo' => $this->resolveImageUrl($settings->logo_url ?? null),
            'logo_url' => $this->resolveImageUrl($settings->logo_url ?? null),
            'cover_image' => $this->restaurantValue($restaurant, 'cover_image'),
            'cover_image_url' => $this->resolveImageUrl($this->restaurantValue($restaurant, 'cover_image')),
            'is_verified' => $this->restaurantValue($restaurant, 'is_verified', false),
            'is_active' => $this->restaurantValue($restaurant, 'is_active', true),
            'business_mode' => $this->normalizeBusinessMode(
                $this->restaurantValue($restaurant, 'business_mode', 'food')
            ),
            'store_type' => $stf['store_type'],
            'store_type_custom' => $stf['store_type_custom'],
        ];
    }

    private function nullableTrim(mixed $value): ?string
    {
        $text = trim((string) ($value ?? ''));

        return $text === '' ? null : $text;
    }

    private function resolveImageUrl(?string $image): ?string
    {
        return app(PublicMediaStorage::class)->publicUrl($image);
    }

    private function toNullableFloat(mixed $v): ?float
    {
        if ($v === null || $v === '') {
            return null;
        }
        if (! is_numeric($v)) {
            return null;
        }
        $f = (float) $v;
        if (! is_finite($f)) {
            return null;
        }

        return $f;
    }

    /**
     * @return list<array{label: string, center_lat: float, center_lng: float, radius_km: float}>|null
     */
    private function normalizeDeliveryZonesInput(mixed $raw): ?array
    {
        if (! is_array($raw) || $raw === []) {
            return null;
        }
        $out = [];
        foreach ($raw as $z) {
            if (! is_array($z)) {
                continue;
            }
            $lat = $this->toNullableFloat($z['center_lat'] ?? null);
            $lng = $this->toNullableFloat($z['center_lng'] ?? null);
            $r = $this->toNullableFloat($z['radius_km'] ?? null);
            if ($lat === null || $lng === null || $r === null || $r <= 0) {
                continue;
            }
            if ($lat < -90.0 || $lat > 90.0 || $lng < -180.0 || $lng > 180.0) {
                continue;
            }
            $label = trim((string) ($z['label'] ?? ''));
            if ($label === '') {
                $label = 'Zone';
            }
            if (mb_strlen($label) > 120) {
                $label = mb_substr($label, 0, 120);
            }
            $out[] = [
                'label' => $label,
                'center_lat' => $lat,
                'center_lng' => $lng,
                'radius_km' => $r,
            ];
        }

        return count($out) > 0 ? $out : null;
    }

    /**
     * @return list<array{label: string, center_lat: float, center_lng: float, radius_km: float}>
     */
    private function readDeliveryZonesForResponse(?Setting $settings): array
    {
        if (! $settings || ! $this->settingsHasColumn('delivery_zones')) {
            return [];
        }
        $raw = $settings->delivery_zones;
        if ($raw === null) {
            return [];
        }
        if (is_string($raw)) {
            $decoded = json_decode($raw, true);
            $raw = is_array($decoded) ? $decoded : [];
        }
        if (! is_array($raw) || $raw === []) {
            return [];
        }
        $n = $this->normalizeDeliveryZonesInput($raw);

        return is_array($n) ? $n : [];
    }
}
