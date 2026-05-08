<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Schema;

class Restaurant extends Model
{
    protected $fillable = [
        'name',
        'slug',
        'email',
        'phone',
        'cover_image',
        'menu_template',
        'menu_primary_color',
        'menu_accent_color',
        'menu_style',
        'instagram',
        'facebook',
        'tiktok',
        'website',
        'google_maps_link',
        'store_lat',
        'store_lng',
        'is_active',
        'is_verified',
        'plan',
        'stripe_account_id',
        'stripe_charges_enabled',
        'stripe_details_submitted',
        'business_mode',
        'store_type',
        'store_type_custom',
        'approval_status',

        // Marketplace flags — managed exclusively from Super Admin.
        // Owner-facing endpoints never expose these in their write
        // payloads; only AdminController::updateRestaurant and the
        // marketplace flags endpoint persist them.
        'is_featured',
        'is_sponsored',
        'listing_priority',
        'featured_until',
        'sponsored_until',

        // Phase 1 listing display data — admin-controlled, surfaced on
        // Discover cards when the corresponding platform setting toggles
        // are enabled. Owners cannot change these from their dashboard.
        'price_level',
        'marketplace_tags',
        'discount_percent',
        'promo_label',
        'has_free_delivery',

        // Phase 2 — denormalized rating data; updated by Review::recalculateRating().
        'rating',
        'reviews_count',
        'commission_percentage',

        /** Per-business product feature flags; highest priority in {@see hasFeature()}. */
        'feature_overrides',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'is_verified' => 'boolean',
        'stripe_charges_enabled' => 'boolean',
        'stripe_details_submitted' => 'boolean',

        // Marketplace flag casts.
        'is_featured' => 'boolean',
        'is_sponsored' => 'boolean',
        'listing_priority' => 'integer',
        'featured_until' => 'datetime',
        'sponsored_until' => 'datetime',

        // Phase 1 listing display data casts.
        'price_level' => 'integer',
        'marketplace_tags' => 'array',
        'discount_percent' => 'integer',
        'has_free_delivery' => 'boolean',

        // Phase 2 — denormalized rating.
        'rating' => 'decimal:2',
        'reviews_count' => 'integer',
        'commission_percentage' => 'decimal:2',

        'feature_overrides' => 'array',
    ];

    public function settings(): HasOne
    {
        return $this->hasOne(Setting::class);
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function tables(): HasMany
    {
        return $this->hasMany(RestaurantTable::class);
    }

    public function tableSessions(): HasMany
    {
        return $this->hasMany(TableSession::class);
    }

    public function stories(): HasMany
    {
        return $this->hasMany(Story::class);
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }

    public function activeItems(): HasMany
    {
        return $this->hasMany(\App\Models\Item::class)->where('is_available', true);
    }

    public function brands(): HasMany
    {
        return $this->hasMany(Brand::class);
    }

    public function marketplaceCategories(): HasMany
    {
        return $this->hasMany(MarketplaceCategory::class);
    }

    public function storeBanners(): HasMany
    {
        return $this->hasMany(StoreBanner::class);
    }

    /**
     * Derives price tier from average active-item price.
     * Uses already-loaded activeItems relation when available (avoids N+1
     * on the public listing endpoint which eager-loads the relation).
     *
     * Thresholds: ≤5 → 1 | >5–12 → 2 | >12–25 → 3 | >25 → 4
     */
    public function calculatePriceLevel(): ?int
    {
        $items = $this->relationLoaded('activeItems')
            ? $this->activeItems
            : $this->activeItems()->get();

        if ($items->isEmpty()) {
            return null;
        }

        $avg = (float) $items->avg('price');

        if ($avg <= 5)  return 1;
        if ($avg <= 12) return 2;
        if ($avg <= 25) return 3;
        return 4;
    }

    /**
     * Computes price tier and persists it to price_level.
     * Call after any item is created, updated, or deleted.
     */
    public function recalculatePriceLevel(): void
    {
        if (!Schema::hasColumn('restaurants', 'price_level')) {
            return;
        }

        $level = $this->calculatePriceLevel();
        $this->timestamps = false;
        $this->update(['price_level' => $level]);
        $this->timestamps = true;
    }

    /**
     * Recomputes rating and reviews_count from the approved reviews in DB
     * and persists the result. Call after any review is created or deleted.
     */
    public function recalculateRating(): void
    {
        if (!\Illuminate\Support\Facades\Schema::hasTable('reviews')) {
            return;
        }

        $stats = $this->reviews()->where('is_approved', true)
            ->selectRaw('COUNT(*) as cnt, AVG(rating) as avg_rating')
            ->first();

        $count = (int) ($stats->cnt ?? 0);
        $avg = $count > 0 ? round((float) $stats->avg_rating, 2) : null;

        $this->timestamps = false;
        $this->update(['rating' => $avg, 'reviews_count' => $count]);
        $this->timestamps = true;
    }

    public function subscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class);
    }

    public function subscription(): HasOne
    {
        return $this->hasOne(Subscription::class)->latestOfMany();
    }

    public function activeSubscription(): HasOne
    {
        return $this->hasOne(Subscription::class)
            ->where('status', 'active')
            ->where('end_date', '>', Carbon::now())
            ->latestOfMany();
    }

    public function isSubscribed(): bool
    {
        $subscription = $this->relationLoaded('activeSubscription')
            ? $this->activeSubscription
            : $this->activeSubscription()->first();

        return (bool) $subscription;
    }

    /**
     * Product feature flags (booleans) stored in {@see Plan::$features}.
     * Omitted keys in plan JSON, or a null/empty `features` column on a subscribed
     * plan, are treated as enabled for backward compatibility.
     */
    public const PRODUCT_PLAN_FLAG_KEYS = [
        'analytics',
        'pdf_export',
        'campaigns',
        'pos',
        'stories',
        'customers_export',
        'smart_ranking',
    ];

    /**
     * Merged plan features: free-tier defaults from config, overridden by the
     * active subscription’s plan (when present and valid). Used for
     * hasFeature / featureValue / featureLimit.
     *
     * Optional flags include: analytics, pos, campaigns (see config/plans.php).
     */
    public function planFeaturesForEnforcement(): array
    {
        $defaults = config('plans.default_enforcement', []);
        if (! is_array($defaults)) {
            $defaults = [
                'stories' => false,
                'max_items' => 20,
                'max_categories' => 5,
                'analytics' => false,
                'pdf_export' => false,
                'pos' => false,
                'campaigns' => false,
                'max_marketplace_categories' => 0,
                'max_store_banners' => 0,
                'max_store_sections' => 0,
                'max_marketplace_promotions' => 0,
                'smart_ranking' => true,
            ];
        }

        $subscription = $this->relationLoaded('activeSubscription')
            ? $this->activeSubscription
            : $this->activeSubscription()->with('plan')->first();

        if (! $subscription?->plan) {
            return $this->applyFeatureOverridesToProductFlags($defaults);
        }

        $raw = $subscription->plan->features;

        if (! is_array($raw) || $raw === []) {
            $out = $defaults;
            foreach (self::PRODUCT_PLAN_FLAG_KEYS as $k) {
                $out[$k] = true;
            }

            return $this->applyFeatureOverridesToProductFlags($out);
        }

        $out = $defaults;
        foreach ($raw as $k => $v) {
            $out[$k] = $v;
        }
        foreach (self::PRODUCT_PLAN_FLAG_KEYS as $k) {
            if (! array_key_exists($k, $raw)) {
                $out[$k] = true;
            }
        }

        return $this->applyFeatureOverridesToProductFlags($out);
    }

    /**
     * Super Admin per-business flags override plan defaults when the key is set.
     * Numeric limits (max_*) are unchanged.
     *
     * @param  array<string, mixed>  $mergedPlanFeatures
     * @return array<string, mixed>
     */
    public function applyFeatureOverridesToProductFlags(array $mergedPlanFeatures): array
    {
        if (! Schema::hasColumn('restaurants', 'feature_overrides')) {
            return $mergedPlanFeatures;
        }

        $raw = $this->getAttribute('feature_overrides');
        if (! is_array($raw) || $raw === []) {
            return $mergedPlanFeatures;
        }

        $out = $mergedPlanFeatures;
        foreach (self::PRODUCT_PLAN_FLAG_KEYS as $k) {
            if (! array_key_exists($k, $raw)) {
                continue;
            }
            $v = $raw[$k];
            if (is_bool($v)) {
                $out[$k] = $v;
            } elseif (is_int($v) || (is_string($v) && is_numeric($v))) {
                $out[$k] = (int) $v !== 0;
            } elseif (is_string($v)) {
                $s = strtolower(trim($v));
                if (in_array($s, ['0', 'false', 'no', 'off', ''], true)) {
                    $out[$k] = false;
                } else {
                    $out[$k] = in_array($s, ['1', 'true', 'yes', 'on'], true) ? true : (bool) $v;
                }
            } else {
                $out[$k] = (bool) $v;
            }
        }

        return $out;
    }

    /**
     * Active subscription plan as a stable API shape (used by /me, login, etc.).
     * Null when there is no current active subscription.
     */
    public function activePlanForApiResponse(): ?array
    {
        $this->loadMissing('activeSubscription.plan');
        $plan = $this->activeSubscription?->plan;
        if (! $plan) {
            return null;
        }

        return [
            'id' => $plan->id,
            'name' => $plan->name,
            'price' => (float) $plan->price,
            'duration_days' => (int) $plan->duration_days,
            'features' => is_array($plan->features) ? $plan->features : [],
            'is_active' => (bool) $plan->is_active,
        ];
    }

    public function hasFeature(string $key): bool
    {
        $v = $this->featureValue($key, false);

        if ($v === null) {
            return false;
        }

        if (is_bool($v)) {
            return $v;
        }

        if (is_int($v) || (is_string($v) && is_numeric($v))) {
            return (int) $v !== 0;
        }

        if (is_string($v)) {
            $s = strtolower(trim($v));
            if (in_array($s, ['0', 'false', 'no', 'off', ''], true)) {
                return false;
            }

            return in_array($s, ['1', 'true', 'yes', 'on'], true);
        }

        return (bool) $v;
    }

    public function featureValue(string $key, mixed $default = null): mixed
    {
        $features = $this->planFeaturesForEnforcement();
        if (array_key_exists($key, $features)) {
            return $features[$key];
        }

        return $default;
    }

    /**
     * Returns a positive limit, or null when the plan allows unlimited
     * (e.g. max_items: -1 or "unlimited"). When unset or empty, free-tier
     * defaults apply for max_items and max_categories — never "unlimited"
     * unless explicitly marked.
     */
    public function featureLimit(string $key): ?int
    {
        $features = $this->planFeaturesForEnforcement();
        $defaults = config('plans.default_enforcement', []);
        if (! is_array($defaults)) {
            $defaults = [];
        }

        $raw = $features[$key] ?? null;

        if (is_string($raw) && strtolower(trim($raw)) === 'unlimited') {
            return null;
        }

        if (is_int($raw) && $raw < 0) {
            return null;
        }

        if (is_string($raw) && is_numeric($raw) && (int) $raw < 0) {
            return null;
        }

        if ($raw === null || $raw === false || $raw === '') {
            if (isset($defaults[$key]) && is_numeric($defaults[$key])) {
                $n = (int) $defaults[$key];

                return $n > 0 ? $n : null;
            }

            return null;
        }

        $n = (int) $raw;

        if ($n > 0) {
            return $n;
        }

        if ($n === 0 && in_array($key, ['max_items', 'max_categories'], true) && isset($defaults[$key])) {
            $d = (int) $defaults[$key];

            return $d > 0 ? $d : null;
        }

        return null;
    }

    /**
     * Marketplace — computed "featured right now" status.
     *
     * A restaurant is featured when the Super Admin toggled the flag
     * on AND either no expiry was set or the expiry is still in the
     * future. This is the single source of truth used by the public
     * listing endpoint and by the Super Admin UI.
     */
    public function isFeaturedActive(?Carbon $now = null): bool
    {
        if (!$this->getAttribute('is_featured')) {
            return false;
        }

        $until = $this->getAttribute('featured_until');

        if (!$until) {
            return true;
        }

        $reference = $now ?? Carbon::now();
        $until = $until instanceof Carbon ? $until : Carbon::parse($until);

        return $until->greaterThan($reference);
    }

    /**
     * Marketplace — computed "sponsored right now" status. Same
     * rule as featured, on the sponsored columns.
     */
    public function isSponsoredActive(?Carbon $now = null): bool
    {
        if (!$this->getAttribute('is_sponsored')) {
            return false;
        }

        $until = $this->getAttribute('sponsored_until');

        if (!$until) {
            return true;
        }

        $reference = $now ?? Carbon::now();
        $until = $until instanceof Carbon ? $until : Carbon::parse($until);

        return $until->greaterThan($reference);
    }

    /**
     * Super Admin approval for operating the business dashboard and public
     * presence. If the column is missing (legacy DB), the business is treated
     * as approved so production tenants keep working.
     */
    public function isApproved(): bool
    {
        if (! Schema::hasColumn('restaurants', 'approval_status')) {
            return true;
        }

        return (string) ($this->getAttribute('approval_status') ?? 'approved') === 'approved';
    }
}
