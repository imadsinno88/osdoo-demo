<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Restaurant;
use App\Support\PublicMediaStorage;
use Carbon\Carbon;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class PublicRestaurantsController extends Controller
{
    public function index()
    {
        $query = Restaurant::query()->with(['settings', 'activeItems']);

        if (Schema::hasColumn('restaurants', 'is_active')) {
            $query->where('is_active', true);
        }

        if (Schema::hasColumn('restaurants', 'visible_publicly')) {
            $query->where('visible_publicly', true);
        }

        if (Schema::hasColumn('restaurants', 'approval_status')) {
            $query->where('approval_status', 'approved');
        } elseif (Schema::hasColumn('restaurants', 'is_approved')) {
            $query->where('is_approved', true);
        }

        // Marketplace ordering — sponsored first, then featured, then
        // admin-picked priority, then most recently added. Every
        // clause is schema-guarded so older environments without the
        // marketplace columns fall back to the original "latest()"
        // ordering without breaking.
        if (Schema::hasColumn('restaurants', 'is_sponsored')) {
            $query->orderByDesc('is_sponsored');
        }

        if (Schema::hasColumn('restaurants', 'is_featured')) {
            $query->orderByDesc('is_featured');
        }

        if (Schema::hasColumn('restaurants', 'listing_priority')) {
            $query->orderByDesc('listing_priority');
        }

        $query->latest();

        $restaurants = $query->get();

        $data = $restaurants->map(function ($restaurant) {
            $slug = null;

            if (!empty($restaurant->slug)) {
                $slug = $restaurant->slug;
            } elseif (!empty($restaurant->username)) {
                $slug = $restaurant->username;
            } else {
                $slug = Str::slug($restaurant->name ?? ('restaurant-' . $restaurant->id));
            }

            $logo = $restaurant->logo ?? null;
            $logoUrl = $restaurant->settings->logo_url ?? null;
            $coverImage = $this->restaurantValue($restaurant, 'cover_image');
            $storeType = $this->restaurantValue($restaurant, 'store_type');
            $storeTypeCustom = $this->restaurantValue($restaurant, 'store_type_custom');
            $businessMode = $this->resolvePublicBusinessMode($restaurant);

            // Marketplace flags — raw values only reflect what Super
            // Admin persisted. Active states defer to the model so
            // expiry logic stays centralised.
            $isFeatured = (bool) $this->restaurantValue($restaurant, 'is_featured', false);
            $isSponsored = (bool) $this->restaurantValue($restaurant, 'is_sponsored', false);
            $listingPriority = (int) $this->restaurantValue($restaurant, 'listing_priority', 0);
            $featuredActive = method_exists($restaurant, 'isFeaturedActive')
                ? (bool) $restaurant->isFeaturedActive()
                : $isFeatured;
            $sponsoredActive = method_exists($restaurant, 'isSponsoredActive')
                ? (bool) $restaurant->isSponsoredActive()
                : $isSponsored;

            // Phase 1 listing display data — schema-guarded so older
            // environments without the migration fall back to null / [].
            $marketplaceTags = $this->restaurantValue($restaurant, 'marketplace_tags');
            $marketplaceTags = is_array($marketplaceTags) ? $marketplaceTags : [];

            $discountPercent = $this->restaurantValue($restaurant, 'discount_percent');

            $priceLevel = $this->restaurantValue($restaurant, 'price_level');

            return [
                'id' => $restaurant->id,
                'name' => $restaurant->name ?? 'Restaurant',
                'slug' => $slug,
                'logo' => $this->resolveImageUrl($logo ?: $logoUrl),
                'logo_url' => $this->resolveImageUrl($logoUrl ?: $logo),
                'image' => $this->resolveImageUrl($logo ?: $logoUrl),
                'cover_image' => $this->resolveImageUrl($coverImage),
                'cover_image_url' => $this->resolveImageUrl($coverImage),
                'cover' => $this->resolveImageUrl($coverImage),
                'city' => $restaurant->city ?? null,
                'description' => $restaurant->description ?: ($restaurant->settings->description ?? null),
                'is_verified' => (bool) ($restaurant->is_verified ?? false),
                'is_active' => (bool) ($restaurant->is_active ?? true),
                'is_open_now' => $this->computeOpenNow($restaurant),

                // Marketplace fields — the public source of truth.
                // Old clients that read only `is_verified` stay
                // unaffected; new clients can branch on the active
                // flags.
                'is_featured' => $isFeatured,
                'is_sponsored' => $isSponsored,
                'listing_priority' => $listingPriority,
                'featured_active' => $featuredActive,
                'sponsored_active' => $sponsoredActive,

                // Geolocation for public discovery (additive; used client-side
                // for distance labels / proximity sort — same shape as menu).
                'store_lat' => $this->restaurantOptionalFloat($restaurant, 'store_lat'),
                'store_lng' => $this->restaurantOptionalFloat($restaurant, 'store_lng'),
                'google_maps_link' => $this->restaurantValue($restaurant, 'google_maps_link'),
                'business_mode' => $businessMode,
                'type' => $businessMode,
                'store_type' => $storeType,
                'store_type_custom' => $storeTypeCustom,

                // Phase 1 listing display data. All fields return null / []
                // when absent so the frontend resolvers gracefully no-op.
                'delivery_time' => $restaurant->settings?->delivery_time !== null
                    ? (int) $restaurant->settings->delivery_time
                    : null,
                'price_level' => $priceLevel !== null ? (int) $priceLevel : null,
                'marketplace_tags' => $marketplaceTags,
                'discount_percent' => $discountPercent !== null ? (int) $discountPercent : null,
                'promo_label' => $this->restaurantValue($restaurant, 'promo_label'),
                'has_free_delivery' => (bool) $this->restaurantValue($restaurant, 'has_free_delivery', false),

                // Phase 2 — denormalized rating data (null when no reviews yet).
                'rating' => $this->restaurantOptionalFloat($restaurant, 'rating'),
                'reviews_count' => Schema::hasColumn('restaurants', 'reviews_count')
                    ? (int) ($restaurant->reviews_count ?? 0)
                    : 0,
            ];
        })->values();

        return response()->json([
            'success' => true,
            'restaurants' => $data,
        ]);
    }

    private function restaurantValue(Restaurant $restaurant, string $column, mixed $fallback = null): mixed
    {
        if (!Schema::hasTable('restaurants') || !Schema::hasColumn('restaurants', $column)) {
            return $fallback;
        }

        return $restaurant->{$column} ?? $fallback;
    }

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

    private function resolveImageUrl(?string $image): ?string
    {
        return app(PublicMediaStorage::class)->publicUrl($image);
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

        // Overnight schedule support (e.g. 18:00 -> 02:00)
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

    /**
     * Align public list JSON with menu/settings: canonical restaurant,
     * grocery, store, hybrid; legacy food → restaurant.
     */
    private function resolvePublicBusinessMode(Restaurant $restaurant): string
    {
        $mode = $this->normalizeBusinessMode(
            $this->restaurantValue($restaurant, 'business_mode')
        );

        if ($mode !== 'restaurant') {
            return $mode;
        }

        $legacyType = $this->normalizeBusinessMode(
            $this->restaurantValue($restaurant, 'type')
        );

        if ($legacyType !== 'restaurant') {
            return $legacyType;
        }

        $storeType = trim((string) $this->restaurantValue($restaurant, 'store_type', ''));
        if ($storeType !== '') {
            return 'store';
        }

        return 'restaurant';
    }

    private function normalizeBusinessMode(mixed $value): string
    {
        $normalized = strtolower(trim((string) ($value ?? '')));

        if (in_array($normalized, ['food', 'restaurant', 'dining'], true)) {
            return 'restaurant';
        }

        if (in_array($normalized, ['grocery', 'market', 'supermarket', 'mini_market', 'minimarket'], true)) {
            return 'grocery';
        }

        if (in_array($normalized, ['store', 'shop', 'retail'], true)) {
            return 'store';
        }

        if (in_array($normalized, ['hybrid', 'mixed'], true)) {
            return 'hybrid';
        }

        return 'restaurant';
    }
}
