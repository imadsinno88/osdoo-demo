<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Item;
use App\Models\MarketplaceCategory;
use App\Models\PaymentMethod;
use App\Models\Restaurant;
use App\Services\PromotionResolver;
use App\Support\PublicMediaStorage;
use App\Support\ResolvesCurrency;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Schema;

class PublicMenuController extends Controller
{
    use ResolvesCurrency;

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

    public function show(Request $request, string $slug): JsonResponse
    {
        $restaurant = Restaurant::with('settings')
            ->where('slug', $slug)
            ->where('is_active', true)
            ->first();

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found',
            ], 404);
        }

        if (! $restaurant->isApproved()) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found',
            ], 404);
        }

        $settings = $restaurant->settings;

        $items = Item::with(['category', 'marketplaceCategory', 'brand'])
            ->where('restaurant_id', $restaurant->id)
            ->where('is_available', true)
            ->orderBy('id', 'asc')
            ->get();

        $businessMode = $this->normalizeBusinessMode(
            $this->restaurantValue($restaurant, 'business_mode', 'food')
        );
        $surface = $this->resolvePublicSurface($request->query('surface'));
        $promotionsEnabled = $businessMode !== 'restaurant';
        $smartRankingEnabled = $businessMode !== 'restaurant'
            && $restaurant->hasFeature('smart_ranking');

        $items = $this->filterItemsForSurface($items, $businessMode, $surface);

        $marketplaceCategories = $businessMode !== 'restaurant'
            ? $this->availableMarketplaceCategoryTree($restaurant->id)
            : [];

        $sortMode = $this->resolveMarketplaceSortMode($request->query('sort'));
        if ($businessMode !== 'restaurant' && !$smartRankingEnabled && !in_array($sortMode, ['popular', 'newest'], true)) {
            $sortMode = 'popular';
        }

        $pricingByItemId = $promotionsEnabled
            ? app(PromotionResolver::class)->resolvePricingForItems($items, (int) $restaurant->id)
            : collect();

        if ($businessMode !== 'restaurant') {
            $items = $this->sortMarketplaceItems($items, $sortMode)->values();
        }

        $categories = $items
            ->pluck('category')
            ->filter()
            ->unique('id')
            ->values()
            ->map(function ($category) use ($items) {
                return [
                    'id' => $category->id,
                    'name' => $category->name,
                    'slug' => $category->slug ?? null,
                    'image' => $this->resolveImageUrl($category->image ?? null),
                    'items_count' => $items->where('category_id', $category->id)->count(),
                ];
            })
            ->values();

        $formattedItems = $items->map(function ($item) use ($pricingByItemId, $businessMode) {
            $pricing = $pricingByItemId->get((int) $item->id, []);
            $price = round((float) ($item->price ?? 0), 2);
            $ordersCount = (int) ($item->orders_count ?? 0);
            $viewsCount = (int) ($item->views_count ?? 0);
            $rankingScore = $businessMode !== 'restaurant'
                ? $this->scoreMarketplaceItem($item)
                : 0;

            return [
                'id' => $item->id,
                'category_id' => $item->category_id,
                'marketplace_category_id' => $item->marketplace_category_id,
                'brand_id' => $item->brand_id,
                'brand_name' => $item->brand?->name,
                'item_kind' => $item->item_kind ?? Item::KIND_FOOD,
                'name' => $item->name,
                'description' => $item->description ?? '',
                'price' => $price,
                'image' => $this->resolveImageUrl($item->image),
                'is_available' => (bool) ($item->is_available ?? false),
                'orders_count' => $ordersCount,
                'views_count' => $viewsCount,
                'last_ordered_at' => $item->last_ordered_at?->toISOString(),
                'ranking_score' => $rankingScore,
                'created_at' => $item->created_at?->toISOString(),
                'original_price' => $businessMode !== 'restaurant'
                    ? ($pricing['original_price'] ?? $price)
                    : $price,
                'final_price' => $businessMode !== 'restaurant'
                    ? ($pricing['final_price'] ?? $price)
                    : $price,
                'discount_value' => $businessMode !== 'restaurant'
                    ? ($pricing['discount_value'] ?? 0.0)
                    : 0.0,
                'discount_price' => $businessMode !== 'restaurant'
                    ? ($pricing['discount_price'] ?? null)
                    : null,
                'discount_label' => $businessMode !== 'restaurant'
                    ? ($pricing['discount_label'] ?? null)
                    : null,
                'is_on_sale' => $businessMode !== 'restaurant'
                    ? (bool) ($pricing['is_on_sale'] ?? false)
                    : false,
            ];
        })->values();

        $dbPaymentMethods = PaymentMethod::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->map(function ($method) {
                $type = $this->normalizePaymentType($method->type);

                return [
                    'id' => $method->id,
                    'name' => $method->name,
                    'type' => $type,
                    'phone' => $method->phone,
                    'account_name' => $method->account_name,
                    'account_number' => $method->account_number,
                    'instructions' => $method->instructions,
                    'payment_link' => $method->payment_link,
                    'sort_order' => (int) ($method->sort_order ?? 0),
                ];
            })
            ->values();

        $legacyPaymentMethods = collect();

        if ((bool) ($settings->cash ?? true)) {
            $legacyPaymentMethods->push([
                'id' => null,
                'name' => 'Cash on Delivery',
                'type' => 'cod',
                'phone' => null,
                'account_name' => null,
                'account_number' => null,
                'instructions' => 'Pay with cash when your order arrives.',
                'payment_link' => null,
                'sort_order' => 0,
            ]);
        }

        if ((bool) ($settings->whish_money ?? false)) {
            $legacyPaymentMethods->push([
                'id' => null,
                'name' => 'Whish Money',
                'type' => 'whish_money',
                'phone' => null,
                'account_name' => null,
                'account_number' => null,
                'instructions' => 'Complete payment using Whish Money instructions provided by the restaurant.',
                'payment_link' => null,
                'sort_order' => 1,
            ]);
        }

        if ((bool) ($settings->monty_pay ?? false)) {
            $legacyPaymentMethods->push([
                'id' => null,
                'name' => 'MontyPay',
                'type' => 'card',
                'phone' => null,
                'account_name' => null,
                'account_number' => null,
                'instructions' => 'Complete payment online using the restaurant payment link.',
                'payment_link' => null,
                'sort_order' => 2,
            ]);
        }

        $paymentMethods = $this->mergePaymentMethods($dbPaymentMethods, $legacyPaymentMethods);

        $cashEnabled = $paymentMethods->contains(fn ($method) => $method['type'] === 'cod');
        $whishEnabled = $paymentMethods->contains(fn ($method) => $method['type'] === 'whish_money');
        $montyEnabled = $paymentMethods->contains(fn ($method) => $method['type'] === 'card');
        $rawMenuTemplate = $this->restaurantValue($restaurant, 'menu_template');
        $rawMenuThemeLegacy = $this->restaurantValue($restaurant, 'menu_theme');
        $rawForMenuTemplate = (is_string($rawMenuTemplate) && trim($rawMenuTemplate) !== '')
            ? $rawMenuTemplate
            : ((is_string($rawMenuThemeLegacy) && trim($rawMenuThemeLegacy) !== '') ? $rawMenuThemeLegacy : null);
        $menuTemplate = $this->normalizeMenuTemplate(
            is_string($rawForMenuTemplate) ? $rawForMenuTemplate : null
        );

        // Currency System — Phase C2 (Display Layer).
        // Additive, read-only exposure of the 4 currency fields stored
        // on the settings row. No existing field is modified and no
        // calculation / price / payment logic changes. Older clients
        // that never look at these keys continue to work unchanged.
        $baseCurrency = $this->normalizeCurrencyCode(
            $settings->base_currency,
            $this->fallbackCurrencyCode()
        );
        $secondaryCurrency = $this->normalizeCurrencyCode(
            $settings->secondary_currency ?? 'LBP',
            'LBP'
        );
        $showSecondaryCurrency = (bool) ($settings->show_secondary_currency ?? false);
        $exchangeRateRaw = $settings->exchange_rate ?? null;
        $exchangeRate = is_numeric($exchangeRateRaw)
            ? (float) $exchangeRateRaw
            : null;

        return response()->json([
            'success' => true,
            'restaurant' => [
                'id' => $restaurant->id,
                'name' => $restaurant->name,
                'username' => $restaurant->slug,
                'description' => $restaurant->description ?: ($settings->description ?? ''),
                'currency' => $baseCurrency,
                'is_open' => $this->computeOpenNow($restaurant),
                'is_verified' => (bool) ($restaurant->is_verified ?? false),
                'logo' => $this->resolveImageUrl(
                    $this->firstStringAmong([
                        $this->restaurantStringIfPresent($restaurant, 'logo'),
                        $this->restaurantStringIfPresent($restaurant, 'logo_url'),
                        $this->restaurantStringIfPresent($restaurant, 'image'),
                        $this->restaurantStringIfPresent($restaurant, 'image_url'),
                        is_string($settings->logo_url ?? null) && trim((string) $settings->logo_url) !== '' ? (string) $settings->logo_url : null,
                    ])
                ),
                'logo_url' => $this->resolveImageUrl(
                    $this->firstStringAmong([
                        $this->restaurantStringIfPresent($restaurant, 'logo_url'),
                        $this->restaurantStringIfPresent($restaurant, 'logo'),
                        $this->restaurantStringIfPresent($restaurant, 'image'),
                        is_string($settings->logo_url ?? null) && trim((string) $settings->logo_url) !== '' ? (string) $settings->logo_url : null,
                    ])
                ),
                'cover_image' => $this->resolveImageUrl(
                    $this->firstStringAmong([
                        $this->restaurantStringIfPresent($restaurant, 'cover_image'),
                        $this->restaurantStringIfPresent($restaurant, 'cover_image_url'),
                        $this->restaurantStringIfPresent($restaurant, 'cover_url'),
                        $this->restaurantStringIfPresent($restaurant, 'cover'),
                    ])
                ),
                'cover_image_url' => $this->resolveImageUrl(
                    $this->firstStringAmong([
                        $this->restaurantStringIfPresent($restaurant, 'cover_image_url'),
                        $this->restaurantStringIfPresent($restaurant, 'cover_image'),
                        $this->restaurantStringIfPresent($restaurant, 'cover_url'),
                        $this->restaurantStringIfPresent($restaurant, 'cover'),
                    ])
                ),
                'menu_template' => $menuTemplate,
                'menu_template_raw' => $rawMenuTemplate,
                'menu_theme_raw' => is_string($rawMenuThemeLegacy) ? $rawMenuThemeLegacy : null,
                'menu_template_source' => (is_string($rawMenuTemplate) && trim($rawMenuTemplate) !== '')
                    ? 'menu_template'
                    : ((is_string($rawMenuThemeLegacy) && trim($rawMenuThemeLegacy) !== '') ? 'menu_theme' : 'default'),
                'menu_primary_color' => $this->restaurantValue($restaurant, 'menu_primary_color', '#14B8A6'),
                'menu_accent_color' => $this->restaurantValue($restaurant, 'menu_accent_color', '#F97316'),
                'menu_style' => $this->restaurantValue($restaurant, 'menu_style', 'light'),
                'phone' => $restaurant->phone ?? ($settings->phone ?? null),
                'whatsapp' => $settings->whatsapp ?? ($restaurant->phone ?? null),
                'email' => $settings->email ?? ($restaurant->email ?? null),
                'address' => $settings->address ?? null,
                'instagram' => $this->restaurantValue($restaurant, 'instagram'),
                'facebook' => $this->restaurantValue($restaurant, 'facebook'),
                'tiktok' => $this->restaurantValue($restaurant, 'tiktok'),
                'website' => $this->restaurantValue($restaurant, 'website'),
                'google_maps_link' => $this->restaurantValue($restaurant, 'google_maps_link'),
                'store_lat' => $this->restaurantOptionalFloat($restaurant, 'store_lat'),
                'store_lng' => $this->restaurantOptionalFloat($restaurant, 'store_lng'),
                'enable_map_picker' => (bool) ($settings->enable_map_picker ?? false),
                'google_maps_api_key' => (string) ($settings->google_maps_api_key ?? ''),
                'opening_time' => $settings->opening_time ? substr((string) $settings->opening_time, 0, 5) : null,
                'closing_time' => $settings->closing_time ? substr((string) $settings->closing_time, 0, 5) : null,
                'use_schedule' => (bool) ($settings->use_schedule ?? true),

                'accepts_orders' => (bool) ($settings->accepts_orders ?? true),
                'enable_table_order' => (bool) ($settings->enable_table_order ?? true),
                'enable_pickup' => (bool) ($settings->enable_pickup ?? true),
                'enable_delivery' => (bool) ($settings->enable_delivery ?? true),

                'delivery_fee' => (float) ($settings->delivery_fee ?? 0),
                'min_order' => (float) ($settings->min_order ?? 0),
                'delivery_time' => (int) ($settings->delivery_time ?? 30),
                'enable_vat' => (bool) ($settings->enable_vat ?? false),
                'vat_percentage' => (float) ($settings->vat_percentage ?? 0),
                'vat_label' => (string) ($settings->vat_label ?? 'VAT'),
                'vat_included_in_prices' => (bool) ($settings->vat_included_in_prices ?? false),

                // Owner delivery pricing (additive; checkout uses with client fallbacks).
                'delivery_price_per_km' => $this->settingsOptionalFloat($settings, 'delivery_price_per_km'),
                'minimum_delivery_fee' => $this->settingsOptionalFloat($settings, 'minimum_delivery_fee', 0.0),
                'max_delivery_distance_km' => $this->settingsOptionalFloat($settings, 'max_delivery_distance_km'),

                'delivery_zones' => $this->readDeliveryZonesForPublic($settings),

                'cash' => $cashEnabled,
                'whish_money' => $whishEnabled,
                'monty_pay' => $montyEnabled,
                'payment_methods' => $paymentMethods->values(),

                // Currency System — Phase C2 (Display Layer) — additive fields.
                'base_currency' => $baseCurrency,
                'secondary_currency' => $secondaryCurrency,
                'show_secondary_currency' => $showSecondaryCurrency,
                'exchange_rate' => $exchangeRate,

                // Business Mode — additive read-back. Consumed by the public
                // menu / shop pages to redirect mismatched visitors
                // (food-only shop opened at /shop/:slug, grocery-only shop
                // opened at /menu/:slug). Defaults to 'food' so any
                // restaurant that predates this migration keeps behaving
                // exactly as before.
                'business_mode' => $businessMode,
            ],
            'categories' => $categories,
            'marketplace_categories' => $marketplaceCategories,
            'items' => $formattedItems,
            'sort_mode' => $businessMode !== 'restaurant' ? $sortMode : null,
            'available_sort_modes' => $businessMode !== 'restaurant'
                ? ($smartRankingEnabled ? ['smart', 'popular', 'newest'] : ['popular', 'newest'])
                : [],
            'storefront_features' => $businessMode !== 'restaurant'
                ? [
                    'smart_ranking' => $smartRankingEnabled,
                    'promotions' => $promotionsEnabled,
                    'sections' => true,
                    'banners' => true,
                ]
                : [],
        ]);
    }

    /**
     * Public JSON uses canonical modes; legacy `food` in the DB becomes
     * `restaurant` in API output.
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

    private function resolvePublicSurface(mixed $value): ?string
    {
        $normalized = strtolower(trim((string) ($value ?? '')));

        return match ($normalized) {
            'menu', 'shop' => $normalized,
            default => null,
        };
    }

    private function filterItemsForSurface(Collection $items, string $businessMode, ?string $surface): Collection
    {
        if ($surface === 'menu' && in_array($businessMode, ['restaurant', 'hybrid'], true)) {
            return $items
                ->filter(fn (Item $item) => $this->normalizeItemKindForMenu($item) === Item::KIND_FOOD)
                ->values();
        }

        if ($surface === 'shop' && in_array($businessMode, ['grocery', 'store', 'hybrid'], true)) {
            return $items
                ->filter(fn (Item $item) => $this->normalizeItemKindForShop($item, $businessMode) === Item::KIND_RETAIL)
                ->values();
        }

        return $items;
    }

    private function normalizeItemKindForMenu(Item $item): string
    {
        $kind = strtolower(trim((string) ($item->item_kind ?? '')));

        return $kind === Item::KIND_RETAIL ? Item::KIND_RETAIL : Item::KIND_FOOD;
    }

    private function normalizeItemKindForShop(Item $item, string $businessMode): ?string
    {
        $kind = strtolower(trim((string) ($item->item_kind ?? '')));

        if (in_array($kind, Item::KINDS, true)) {
            return $kind;
        }

        // Legacy grocery/store records may predate item_kind and should keep
        // rendering in the storefront. Hybrid records remain strict to avoid
        // leaking food items into /shop.
        if (in_array($businessMode, ['grocery', 'store'], true)) {
            return Item::KIND_RETAIL;
        }

        return null;
    }

    private function mergePaymentMethods(Collection $dbMethods, Collection $legacyMethods): Collection
    {
        $merged = collect();

        foreach ($dbMethods as $method) {
            $merged->push($method);
        }

        foreach ($legacyMethods as $legacy) {
            $exists = $merged->contains(function ($method) use ($legacy) {
                return ($method['type'] ?? null) === ($legacy['type'] ?? null);
            });

            if (!$exists) {
                $merged->push($legacy);
            }
        }

        return $merged
            ->sortBy(function ($method) {
                return [
                    (int) ($method['sort_order'] ?? 0),
                    (string) ($method['name'] ?? ''),
                ];
            })
            ->values();
    }

    private function normalizePaymentType(?string $type): string
    {
        $value = strtolower(trim((string) $type));

        if (in_array($value, ['cod', 'cash', 'cash_on_delivery', 'cash on delivery'], true)) {
            return 'cod';
        }

        if (in_array($value, ['whish', 'whish money', 'whish_money'], true)) {
            return 'whish_money';
        }

        if (in_array($value, ['monty_pay', 'montypay', 'tap', 'tap_payments', 'tap payments', 'stripe', 'gateway', 'online_card', 'online-card', 'card_gateway', 'card'], true)) {
            return 'card';
        }

        return 'manual';
    }

    private function availableMarketplaceCategoryTree(int $restaurantId): array
    {
        $roots = MarketplaceCategory::query()
            ->whereNull('parent_id')
            ->where('is_active', true)
            ->where(function ($query) use ($restaurantId) {
                $query->whereNull('restaurant_id')
                    ->orWhere('restaurant_id', $restaurantId);
            })
            ->withCount('items')
            ->with('childrenRecursive')
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();

        return $this->serializeMarketplaceCategories($roots);
    }

    private function serializeMarketplaceCategories(Collection $categories, array $ancestorNames = []): array
    {
        return $categories
            ->filter(fn (MarketplaceCategory $category) => (bool) ($category->is_active ?? true))
            ->map(function (MarketplaceCategory $category) use ($ancestorNames) {
                $pathNames = [...$ancestorNames, $category->name];

                return [
                    'id' => $category->id,
                    'restaurant_id' => $category->restaurant_id,
                    'parent_id' => $category->parent_id,
                    'name' => $category->name,
                    'slug' => $category->slug,
                    'is_active' => (bool) ($category->is_active ?? true),
                    'sort_order' => (int) ($category->sort_order ?? 0),
                    'items_count' => (int) ($category->items_count ?? 0),
                    'image_path' => $category->image_path,
                    'image' => $this->resolveImageUrl($category->image_path),
                    'depth' => count($ancestorNames),
                    'path' => implode(' / ', $pathNames),
                    'children' => $this->serializeMarketplaceCategories(
                        $category->childrenRecursive ?? collect(),
                        $pathNames
                    ),
                ];
            })
            ->values()
            ->all();
    }

    private function resolveMarketplaceSortMode(mixed $value): string
    {
        $normalized = strtolower(trim((string) ($value ?? 'smart')));

        return match ($normalized) {
            'trending', 'popular', 'newest', 'smart' => $normalized,
            default => 'smart',
        };
    }

    private function sortMarketplaceItems(Collection $items, string $sortMode): Collection
    {
        return $items->sort(function (Item $left, Item $right) use ($sortMode) {
            return match ($sortMode) {
                'popular' => $this->compareMarketplaceItems(
                    $left,
                    $right,
                    ['orders_count', 'views_count', 'score', 'created_at', 'id']
                ),
                'newest' => $this->compareMarketplaceItems(
                    $left,
                    $right,
                    ['created_at', 'score', 'orders_count', 'id']
                ),
                default => $this->compareMarketplaceItems(
                    $left,
                    $right,
                    ['score', 'orders_count', 'views_count', 'created_at', 'id']
                ),
            };
        });
    }

    private function compareMarketplaceItems(Item $left, Item $right, array $priority): int
    {
        foreach ($priority as $field) {
            $result = match ($field) {
                'score' => $this->compareDescending(
                    $this->scoreMarketplaceItem($left),
                    $this->scoreMarketplaceItem($right)
                ),
                'created_at' => $this->compareDescending(
                    $left->created_at?->getTimestamp() ?? 0,
                    $right->created_at?->getTimestamp() ?? 0
                ),
                default => $this->compareDescending(
                    (int) ($left->{$field} ?? 0),
                    (int) ($right->{$field} ?? 0)
                ),
            };

            if ($result !== 0) {
                return $result;
            }
        }

        return 0;
    }

    private function compareDescending(int|float $left, int|float $right): int
    {
        return $right <=> $left;
    }

    private function scoreMarketplaceItem(Item $item): int
    {
        $ordersCount = (int) ($item->orders_count ?? 0);
        $viewsCount = (int) ($item->views_count ?? 0);
        $recentBoost = 0;

        if ($item->last_ordered_at instanceof Carbon && $item->last_ordered_at->greaterThanOrEqualTo(now()->subDays(7))) {
            $recentBoost = 10;
        }

        return ($ordersCount * 3) + $viewsCount + $recentBoost;
    }

    private function resolveImageUrl(?string $image): ?string
    {
        return app(PublicMediaStorage::class)->publicUrl($image);
    }

    /**
     * Read a settings column when present and migrated; otherwise default.
     *
     * @param  mixed  $defaultWhenMissing  Default when column missing, or when value is null (for optional max).
     */
    private function settingsOptionalFloat(?object $settings, string $column, mixed $defaultWhenMissing = null): mixed
    {
        if (!$settings || !Schema::hasColumn('settings', $column)) {
            return $defaultWhenMissing;
        }
        $v = $settings->{$column} ?? null;
        if ($v === null) {
            return $defaultWhenMissing;
        }

        return (float) $v;
    }

    private function restaurantValue(Restaurant $restaurant, string $column, mixed $fallback = null): mixed
    {
        if (!Schema::hasTable('restaurants') || !Schema::hasColumn('restaurants', $column)) {
            return $fallback;
        }

        return $restaurant->{$column} ?? $fallback;
    }

    private function restaurantStringIfPresent(Restaurant $restaurant, string $column): ?string
    {
        if (!Schema::hasTable('restaurants') || !Schema::hasColumn('restaurants', $column)) {
            return null;
        }

        $v = $restaurant->{$column} ?? null;
        if (!is_string($v) || trim($v) === '') {
            return null;
        }

        return $v;
    }

    /**
     * @param  array<int, string|null>  $candidates
     */
    private function firstStringAmong(array $candidates): ?string
    {
        foreach ($candidates as $c) {
            if (is_string($c) && trim($c) !== '') {
                return $c;
            }
        }

        return null;
    }

    /**
     * Expose a nullable float column on the restaurant row for the public
     * menu payload; returns null when the column is missing or unset.
     */
    private function restaurantOptionalFloat(Restaurant $restaurant, string $column): ?float
    {
        if (!Schema::hasTable('restaurants') || !Schema::hasColumn('restaurants', $column)) {
            return null;
        }
        $v = $restaurant->{$column} ?? null;
        if ($v === null) {
            return null;
        }

        return (float) $v;
    }

    /**
     * @return list<array{label: string, center_lat: float, center_lng: float, radius_km: float}>
     */
    private function readDeliveryZonesForPublic($settings): array
    {
        if (! $settings || ! Schema::hasTable('settings') || ! Schema::hasColumn('settings', 'delivery_zones')) {
            return [];
        }
        $raw = $settings->delivery_zones ?? null;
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
        $out = [];
        foreach ($raw as $z) {
            if (! is_array($z)) {
                continue;
            }
            $lat = isset($z['center_lat']) && is_numeric($z['center_lat']) ? (float) $z['center_lat'] : null;
            $lng = isset($z['center_lng']) && is_numeric($z['center_lng']) ? (float) $z['center_lng'] : null;
            $r = isset($z['radius_km']) && is_numeric($z['radius_km']) ? (float) $z['radius_km'] : null;
            if ($lat === null || $lng === null || $r === null || $r <= 0) {
                continue;
            }
            if ($lat < -90.0 || $lat > 90.0 || $lng < -180.0 || $lng > 180.0) {
                continue;
            }
            $label = trim((string) ($z['label'] ?? 'Zone')) ?: 'Zone';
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

        return $out;
    }

    private function normalizeMenuTemplate(?string $value): string
    {
        $template = strtolower(trim((string) $value));

        if (in_array($template, self::MENU_TEMPLATES, true)) {
            return $template;
        }

        return 'modern';
    }

    private function computeOpenNow($restaurant): bool
    {
        $isActive = (bool) ($restaurant->is_active ?? true);

        if (!$isActive) {
            return false;
        }

        $settings = $restaurant->settings;

        if (!$settings) {
            return $isActive;
        }

        $acceptsOrders = (bool) ($settings->accepts_orders ?? true);
        if (!$acceptsOrders) {
            return false;
        }

        $useSchedule = (bool) ($settings->use_schedule ?? true);
        if (!$useSchedule) {
            return true;
        }

        $openingTime = $this->normalizeTime($settings->opening_time ?? null);
        $closingTime = $this->normalizeTime($settings->closing_time ?? null);

        if (!$openingTime || !$closingTime) {
            return true;
        }

        $now = Carbon::now();
        $today = $now->toDateString();

        $openAt = Carbon::parse($today . ' ' . $openingTime);
        $closeAt = Carbon::parse($today . ' ' . $closingTime);

        if ($closeAt->lessThanOrEqualTo($openAt)) {
            if ($now->lessThan($openAt)) {
                $openAt->subDay();
            } else {
                $closeAt->addDay();
            }
        }

        return $now->between($openAt, $closeAt);
    }

    private function normalizeTime($value): ?string
    {
        if (!$value) {
            return null;
        }

        $value = substr((string) $value, 0, 5);

        return preg_match('/^\d{2}:\d{2}$/', $value) ? $value : null;
    }
}
