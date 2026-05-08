<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Item;
use App\Models\Order;
use Illuminate\Database\Eloquent\Builder;
use App\Models\PaymentTransaction;
use App\Models\Plan;
use App\Models\Restaurant;
use App\Models\Setting;
use App\Models\StoreBanner;
use App\Models\StoreSection;
use App\Models\Subscription;
use App\Models\User;
use App\Support\PublicMediaStorage;
use App\Support\ResolvesCurrency;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AdminController extends Controller
{
    use ResolvesCurrency;

    /** Canonical modes Super Admin can assign (DB stores normalized values). */
    private const ADMIN_BUSINESS_MODES = [
        'restaurant',
        'grocery',
        'store',
        'hybrid',
    ];

    /** Allowed `store_type` when `business_mode` is `store` — must stay aligned with `SettingController`. */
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

    /**
     * Terminal successful fulfillment for revenue / AOV / completed counts.
     * Kept separate from payment state so admin metrics are not double-counted or
     * mixed with in-flight paid orders.
     */
    private const FULFILMENT_SUCCESS_STATUSES = [
        'completed',
        'delivered',
    ];

    public function summary(Request $request)
    {
        $guard = $this->guardAdmin($request);

        if ($guard) {
            return $guard;
        }

        $fulfil = $this->fulfilmentRevenueStats();
        $revenueByCurrency = $fulfil['revenue_by_currency'];
        $singleRevenueCurrency = count($revenueByCurrency) === 1
            ? (string) ($revenueByCurrency[0]['currency'] ?? '')
            : null;
        $singleRevenueTotal = count($revenueByCurrency) === 1
            ? (float) ($revenueByCurrency[0]['total'] ?? 0)
            : null;

        return response()->json([
            'currency' => $singleRevenueCurrency,
            'currency_scope' => $singleRevenueCurrency ? 'single_currency' : 'multi_currency',
            'total_restaurants' => $this->restaurantsTableExists()
                ? Restaurant::query()->count()
                : 0,
            'total_grocery_stores' => $this->countRestaurantsByBusinessModes(['grocery', 'store', 'hybrid']),
            'total_restaurant_stores' => $this->countRestaurantsByBusinessModes(['restaurant']),
            'active_restaurants' => $this->restaurantsTableHasColumn('is_active')
                ? Restaurant::query()->where('is_active', true)->count()
                : 0,
            'total_users' => $this->usersTableExists()
                ? User::query()->count()
                : 0,
            'total_orders' => $this->ordersTableExists()
                ? Order::query()->count()
                : 0,
            'total_revenue' => $singleRevenueTotal,
            'total_revenue_merged' => $fulfil['revenue'],
            'revenue_by_currency' => $revenueByCurrency,
            'has_mixed_revenue_currencies' => count($revenueByCurrency) > 1,
            'fulfilled_orders' => $fulfil['fulfilled_count'],
            'total_items' => $this->itemsTableExists()
                ? Item::query()->count()
                : 0,
            'top_stores' => $this->adminTopStores(),
            'total_customers' => $this->customersTableExists()
                ? Customer::query()->count()
                : 0,
        ]);
    }

    public function analytics(Request $request)
    {
        $guard = $this->guardAdmin($request);

        if ($guard) {
            return $guard;
        }

        $totalOrders = $this->ordersTableExists()
            ? Order::query()->count()
            : 0;

        $fulfil = $this->fulfilmentRevenueStats();
        $fulfilledCount = $fulfil['fulfilled_count'];
        $revenueByCurrency = $fulfil['revenue_by_currency'];
        $fulfilledByCurrency = $fulfil['fulfilled_by_currency'];
        $totalRevenue = $fulfil['revenue'];
        $singleRevenueCurrency = count($revenueByCurrency) === 1
            ? (string) ($revenueByCurrency[0]['currency'] ?? '')
            : null;
        $averageOrderValue = count($revenueByCurrency) === 1 && $fulfilledCount > 0
            ? round((float) ($revenueByCurrency[0]['total'] ?? 0) / $fulfilledCount, 2)
            : null;

        $averageOrderValueByCurrency = collect($revenueByCurrency)
            ->map(function (array $entry) use ($fulfilledByCurrency) {
                $currency = (string) ($entry['currency'] ?? '');
                $count = (int) ($fulfilledByCurrency[$currency] ?? 0);

                return [
                    'currency' => $currency,
                    'average' => $count > 0
                        ? round(((float) ($entry['total'] ?? 0)) / $count, 2)
                        : 0.0,
                    'orders' => $count,
                ];
            })
            ->values()
            ->all();

        $payload = [
            'currency' => $singleRevenueCurrency,
            'currency_scope' => $singleRevenueCurrency ? 'single_currency' : 'multi_currency',
            'total_restaurants' => $this->restaurantsTableExists()
                ? Restaurant::query()->count()
                : 0,
            'active_restaurants' => $this->restaurantsTableHasColumn('is_active')
                ? Restaurant::query()->where('is_active', true)->count()
                : 0,
            'total_users' => $this->usersTableExists()
                ? User::query()->count()
                : 0,
            'total_customers' => $this->customersTableExists()
                ? Customer::query()->count()
                : 0,
            'total_orders' => $totalOrders,
            'pending_orders' => $this->countOrdersByStatuses(['pending']),
            'active_orders' => $this->countOrdersByStatuses([
                'confirmed',
                'preparing',
                'ready',
                'out_for_delivery',
            ]),
            'completed_orders' => $fulfilledCount,
            'cancelled_orders' => $this->countOrdersByStatuses(['cancelled', 'canceled']),
            'total_revenue' => count($revenueByCurrency) === 1
                ? (float) ($revenueByCurrency[0]['total'] ?? 0)
                : null,
            'total_revenue_merged' => $totalRevenue,
            'revenue_by_currency' => $revenueByCurrency,
            'fulfilled_orders_by_currency' => $fulfilledByCurrency,
            'has_mixed_revenue_currencies' => count($revenueByCurrency) > 1,
            'average_order_value' => $averageOrderValue,
            'average_order_value_by_currency' => $averageOrderValueByCurrency,
            'fulfilled_orders' => $fulfilledCount,
        ];

        // Additive: payment-based totals (only when both columns exist — distinct from fulfillment).
        if ($this->ordersTableHasColumn('status') && $this->ordersTableHasColumn('payment_status') && $this->ordersTableHasColumn('total')) {
            $paidMetrics = $this->collectOrderMetricsByCurrency(
                Order::query()->where('payment_status', 'paid')
            );
            $paidByCurrency = $paidMetrics['totals_by_currency'];
            $payload['paid_orders'] = (int) $paidMetrics['count'];
            $payload['paid_revenue'] = count($paidByCurrency) === 1
                ? (float) ($paidByCurrency[0]['total'] ?? 0)
                : null;
            $payload['paid_revenue_merged'] = (float) $paidMetrics['total'];
            $payload['paid_revenue_by_currency'] = $paidByCurrency;
            $payload['paid_orders_by_currency'] = $paidMetrics['counts_by_currency'];
        }

        return response()->json($payload);
    }

    public function restaurants(Request $request)
    {
        $guard = $this->guardAdmin($request);

        if ($guard) {
            return $guard;
        }

        if (!$this->restaurantsTableExists()) {
            return response()->json([
                'restaurants' => [],
            ]);
        }

        $query = Restaurant::query()
            ->with(['users' => function ($query) {
                $query->select('id', 'restaurant_id', 'name', 'email', 'role')
                    ->orderByRaw("CASE WHEN role = 'owner' THEN 0 ELSE 1 END")
                    ->orderBy('id');
            }])
            ->withCount([
                'orders',
                'users',
            ])
            ->latest();

        $restaurants = $query->get()
            ->map(fn (Restaurant $restaurant) => $this->transformRestaurant($restaurant))
            ->values();

        return response()->json([
            'restaurants' => $restaurants,
        ]);
    }

    public function storeRestaurant(Request $request)
    {
        $guard = $this->guardAdmin($request);

        if ($guard) {
            return $guard;
        }

        if (!$this->restaurantsTableExists()) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant management is not available.',
            ], 422);
        }

        $rules = [
            'name' => ['required', 'string', 'max:255'],
            'owner_name' => ['required', 'string', 'max:255'],
            'owner_email' => [
                'required',
                'email',
                'max:255',
                Rule::unique('users', 'email'),
            ],
            'owner_password' => ['required', 'string', 'min:8', 'confirmed'],
        ];

        if (Schema::hasTable('users') && Schema::hasColumn('users', 'phone')) {
            $rules['owner_phone'] = ['nullable', 'string', 'max:50'];
        }

        $request->merge([
            'owner_email' => $this->normalizeEmail($request->input('owner_email')),
        ]);

        if ($this->restaurantsTableHasColumn('slug')) {
            $rules['slug'] = ['nullable', 'string', 'max:255', Rule::unique('restaurants', 'slug')];
        }

        if ($this->restaurantsTableHasColumn('email')) {
            $rules['email'] = ['nullable', 'email', 'max:255'];
        }

        if ($this->restaurantsTableHasColumn('phone')) {
            $rules['phone'] = ['nullable', 'string', 'max:50'];
        }

        if ($this->restaurantsTableHasColumn('commission_percentage')) {
            $rules['commission_percentage'] = ['nullable', 'numeric', 'min:0', 'max:100'];
        }

        if ($this->restaurantsTableHasColumn('plan')) {
            $rules['plan'] = ['nullable', 'string', 'in:free,pro,premium'];
        }

        if ($this->restaurantsTableHasColumn('is_active')) {
            $rules['is_active'] = ['nullable', 'boolean'];
        }

        if ($this->restaurantsTableHasColumn('is_verified')) {
            $rules['is_verified'] = ['nullable', 'boolean'];
        }

        $this->addMarketplaceRules($rules);
        $this->addListingDataRules($rules);
        $this->addFeatureOverrideRules($rules);
        $this->addAdminBusinessModeRules($rules, $request, null, true);

        $validated = $request->validate($rules);

        $restaurant = DB::transaction(function () use ($validated) {
            $attributes = $this->restaurantAttributesFromPayload($validated, true);
            $this->mergeAdminBusinessModeIntoAttributes($attributes, $validated, null, true);

            if ($this->restaurantsTableHasColumn('slug')) {
                $attributes['slug'] = $this->prepareRestaurantSlug(
                    $validated['slug'] ?? null,
                    $validated['name']
                );
            }

            if ($this->restaurantsTableHasColumn('approval_status')) {
                $attributes['approval_status'] = 'pending';
            }

            $restaurant = Restaurant::query()->create($attributes);

            $this->ensureRestaurantSettings($restaurant);

            $userPayload = [
                'restaurant_id' => $restaurant->id,
                'name' => trim($validated['owner_name']),
                'email' => $this->normalizeEmail($validated['owner_email']),
                'password' => Hash::make($validated['owner_password']),
                'role' => 'owner',
            ];

            if (Schema::hasTable('users') && Schema::hasColumn('users', 'phone') && ! empty($validated['owner_phone'] ?? null)) {
                $userPayload['phone'] = trim((string) $validated['owner_phone']);
            }

            User::query()->create($userPayload);

            return $restaurant;
        });

        return response()->json([
            'success' => true,
            'message' => 'Restaurant created successfully.',
            'restaurant' => $this->transformRestaurant($restaurant->fresh()),
        ], 201);
    }

    public function updateRestaurant(Request $request, $id)
    {
        $guard = $this->guardAdmin($request);

        if ($guard) {
            return $guard;
        }

        $restaurant = Restaurant::query()->findOrFail($id);
        $submittedOwnerEmail = $this->normalizeEmail($request->input('owner_email'));
        $ownerForValidation = $submittedOwnerEmail !== ''
            ? $this->restaurantUserByEmail($restaurant, $submittedOwnerEmail)
            : null;
        $ownerForValidation ??= $this->restaurantOwner($restaurant);

        $rules = [
            'name' => ['required', 'string', 'max:255'],
            'owner_name' => ['nullable', 'string', 'max:255'],
            'owner_email' => [
                'nullable',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($ownerForValidation?->id),
            ],
        ];

        if ($this->restaurantsTableHasColumn('slug')) {
            $rules['slug'] = [
                'nullable',
                'string',
                'max:255',
                Rule::unique('restaurants', 'slug')->ignore($restaurant->id),
            ];
        }

        if ($this->restaurantsTableHasColumn('email')) {
            $rules['email'] = ['nullable', 'email', 'max:255'];
        }

        if ($this->restaurantsTableHasColumn('phone')) {
            $rules['phone'] = ['nullable', 'string', 'max:50'];
        }

        if ($this->restaurantsTableHasColumn('commission_percentage')) {
            $rules['commission_percentage'] = ['nullable', 'numeric', 'min:0', 'max:100'];
        }

        if ($this->restaurantsTableHasColumn('plan')) {
            $rules['plan'] = ['nullable', 'string', 'in:free,pro,premium'];
        }

        if ($this->restaurantsTableHasColumn('is_active')) {
            $rules['is_active'] = ['nullable', 'boolean'];
        }

        if ($this->restaurantsTableHasColumn('is_verified')) {
            $rules['is_verified'] = ['nullable', 'boolean'];
        }

        $this->addMarketplaceRules($rules);
        $this->addListingDataRules($rules);
        $this->addFeatureOverrideRules($rules);
        $this->addAdminBusinessModeRules($rules, $request, $restaurant, false);

        $validated = $request->validate($rules);

        $restaurant = DB::transaction(function () use ($restaurant, $validated) {
            $attributes = $this->restaurantAttributesFromPayload($validated);
            $this->mergeAdminBusinessModeIntoAttributes($attributes, $validated, $restaurant, false);

            if ($this->restaurantsTableHasColumn('slug')) {
                $attributes['slug'] = $this->prepareRestaurantSlug(
                    $validated['slug'] ?? null,
                    $validated['name'],
                    (int) $restaurant->id
                );
            }

            $restaurant->update($attributes);

            $owner = !empty($validated['owner_email'])
                ? $this->restaurantUserByEmail($restaurant, $validated['owner_email'])
                : null;
            $owner ??= $this->restaurantOwner($restaurant);

            if ($owner && (!empty($validated['owner_name']) || !empty($validated['owner_email']))) {
                $ownerAttributes = [];

                if (!empty($validated['owner_name'])) {
                    $ownerAttributes['name'] = trim($validated['owner_name']);
                }

                if (!empty($validated['owner_email'])) {
                    $ownerAttributes['email'] = $this->normalizeEmail($validated['owner_email']);
                }

                if (!empty($ownerAttributes)) {
                    $owner->update($ownerAttributes);
                }
            }

            return $restaurant;
        });

        return response()->json([
            'success' => true,
            'message' => 'Restaurant updated successfully.',
            'restaurant' => $this->transformRestaurant($restaurant->fresh()),
        ]);
    }

    public function destroyRestaurant(Request $request, $id)
    {
        $guard = $this->guardAdmin($request);

        if ($guard) {
            return $guard;
        }

        $restaurant = Restaurant::query()->findOrFail($id);
        $ordersCount = $this->ordersTableExists()
            ? Order::query()->where('restaurant_id', $restaurant->id)->count()
            : 0;

        if ($ordersCount > 0) {
            return response()->json([
                'success' => false,
                'message' => 'This restaurant has existing orders and cannot be deleted safely. Disable it instead.',
            ], 422);
        }

        DB::transaction(function () use ($restaurant) {
            if ($this->usersTableExists() && Schema::hasColumn('users', 'restaurant_id')) {
                User::query()
                    ->where('restaurant_id', $restaurant->id)
                    ->where('role', 'owner')
                    ->update(['restaurant_id' => null]);
            }

            $restaurant->delete();
        });

        return response()->json([
            'success' => true,
            'message' => 'Restaurant deleted successfully.',
        ]);
    }

    public function toggleRestaurant(Request $request, $id)
    {
        $guard = $this->guardAdmin($request);

        if ($guard) {
            return $guard;
        }

        $restaurant = Restaurant::query()->findOrFail($id);

        if (!$this->restaurantsTableHasColumn('is_active')) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant activation is not available.',
                'restaurant' => $this->transformRestaurant($restaurant),
            ], 422);
        }

        $restaurant->update([
            'is_active' => !((bool) $restaurant->is_active),
        ]);

        return response()->json([
            'success' => true,
            'message' => $restaurant->is_active
                ? 'Restaurant enabled successfully.'
                : 'Restaurant disabled successfully.',
            'restaurant' => $this->transformRestaurant($restaurant->fresh()),
        ]);
    }

    public function verifyRestaurant(Request $request, $id)
    {
        $guard = $this->guardAdmin($request);

        if ($guard) {
            return $guard;
        }

        $restaurant = Restaurant::query()->findOrFail($id);

        if (!$this->restaurantsTableHasColumn('is_verified')) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant verification is not available.',
                'restaurant' => $this->transformRestaurant($restaurant),
            ], 422);
        }

        $shouldVerify = $request->isMethod('patch')
            ? !((bool) $restaurant->is_verified)
            : true;

        $restaurant->update([
            'is_verified' => $shouldVerify,
        ]);

        return response()->json([
            'success' => true,
            'message' => $restaurant->is_verified
                ? 'Restaurant verified successfully.'
                : 'Restaurant verification removed successfully.',
            'restaurant' => $this->transformRestaurant($restaurant->fresh()),
        ]);
    }

    public function unverifyRestaurant(Request $request, $id)
    {
        $guard = $this->guardAdmin($request);

        if ($guard) {
            return $guard;
        }

        $restaurant = Restaurant::query()->findOrFail($id);

        if (!$this->restaurantsTableHasColumn('is_verified')) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant verification is not available.',
                'restaurant' => $this->transformRestaurant($restaurant),
            ], 422);
        }

        $restaurant->update([
            'is_verified' => false,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Restaurant verification removed successfully.',
            'restaurant' => $this->transformRestaurant($restaurant->fresh()),
        ]);
    }

    public function updateRestaurantApproval(Request $request, $id)
    {
        $guard = $this->guardAdmin($request);

        if ($guard) {
            return $guard;
        }

        if (! $this->restaurantsTableHasColumn('approval_status')) {
            return response()->json([
                'success' => false,
                'message' => 'Business approval is not available in this environment.',
            ], 422);
        }

        $validated = $request->validate([
            'approval_status' => ['required', 'string', 'in:pending,approved,rejected'],
        ]);

        $restaurant = Restaurant::query()->findOrFail($id);
        $restaurant->approval_status = $validated['approval_status'];
        $restaurant->save();

        return response()->json([
            'success' => true,
            'message' => 'Business approval status updated.',
            'restaurant' => $this->transformRestaurant($restaurant->fresh()),
        ]);
    }

    public function updateRestaurantPlan(Request $request, $id)
    {
        $guard = $this->guardAdmin($request);

        if ($guard) {
            return $guard;
        }

        if (! Schema::hasTable('subscriptions') || ! Schema::hasTable('plans')) {
            return response()->json([
                'success' => false,
                'message' => 'Subscription plans are not available in this environment.',
            ], 422);
        }

        $validated = $request->validate([
            'plan_id' => ['required', 'integer', 'exists:plans,id'],
        ]);

        $restaurant = Restaurant::query()->findOrFail($id);

        $plan = Plan::query()
            ->where('is_active', true)
            ->whereKey($validated['plan_id'])
            ->firstOrFail();

        $now = Carbon::now();

        DB::transaction(function () use ($restaurant, $plan, $now) {
            Subscription::query()
                ->where('restaurant_id', $restaurant->id)
                ->where('status', 'active')
                ->update(['status' => 'cancelled']);

            Subscription::query()->create([
                'restaurant_id' => $restaurant->id,
                'plan_id' => $plan->id,
                'start_date' => $now,
                'end_date' => $now->copy()->addDays((int) $plan->duration_days),
                'status' => 'active',
                'auto_renew' => false,
                'payment_provider' => 'manual',
                'payment_status' => 'paid',
                'reminder_before_days' => 3,
            ]);
        });

        $restaurant = $restaurant->fresh();

        return response()->json([
            'success' => true,
            'message' => 'Plan assigned to this business successfully.',
            'restaurant' => $this->transformRestaurant($restaurant),
        ]);
    }

    public function showRestaurant(Request $request, $id)
    {
        $guard = $this->guardAdmin($request);

        if ($guard) {
            return $guard;
        }

        $restaurant = Restaurant::query()->findOrFail($id);

        return response()->json([
            'restaurant' => $this->transformRestaurant($restaurant),
            'details' => [
                'banners' => $this->adminRestaurantBanners($restaurant),
                'sections' => $this->adminRestaurantSections($restaurant),
            ],
        ]);
    }

    public function updateRestaurantBannerStatus(Request $request, int $restaurantId, int $bannerId)
    {
        $guard = $this->guardAdmin($request);

        if ($guard) {
            return $guard;
        }

        $validated = $request->validate([
            'is_active' => ['required', 'boolean'],
        ]);

        $restaurant = Restaurant::query()->findOrFail($restaurantId);
        $banner = StoreBanner::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($bannerId)
            ->firstOrFail();

        $banner->update([
            'is_active' => (bool) $validated['is_active'],
        ]);

        return response()->json([
            'success' => true,
            'message' => $banner->is_active
                ? 'Banner enabled successfully.'
                : 'Banner disabled successfully.',
            'banner' => $this->serializeAdminStoreBanner($banner->fresh()),
        ]);
    }

    public function updateRestaurantSectionStatus(Request $request, int $restaurantId, int $sectionId)
    {
        $guard = $this->guardAdmin($request);

        if ($guard) {
            return $guard;
        }

        $validated = $request->validate([
            'is_active' => ['required', 'boolean'],
        ]);

        $restaurant = Restaurant::query()->findOrFail($restaurantId);
        $section = StoreSection::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($sectionId)
            ->firstOrFail();

        $section->update([
            'is_active' => (bool) $validated['is_active'],
        ]);

        return response()->json([
            'success' => true,
            'message' => $section->is_active
                ? 'Section enabled successfully.'
                : 'Section disabled successfully.',
            'section' => $this->serializeAdminStoreSection($section->fresh()),
        ]);
    }

    private function adminRestaurantBanners(Restaurant $restaurant): array
    {
        if (!Schema::hasTable('store_banners')) {
            return [];
        }

        return StoreBanner::query()
            ->where('restaurant_id', $restaurant->id)
            ->with('storeSection:id,title')
            ->orderBy('sort_order')
            ->orderByDesc('id')
            ->get()
            ->map(fn (StoreBanner $banner) => $this->serializeAdminStoreBanner($banner))
            ->values()
            ->all();
    }

    private function adminRestaurantSections(Restaurant $restaurant): array
    {
        if (!Schema::hasTable('store_sections')) {
            return [];
        }

        return StoreSection::query()
            ->where('restaurant_id', $restaurant->id)
            ->with('marketplaceCategory:id,name')
            ->withCount('manualItems')
            ->orderBy('sort_order')
            ->orderByDesc('id')
            ->get()
            ->map(fn (StoreSection $section) => $this->serializeAdminStoreSection($section))
            ->values()
            ->all();
    }

    private function serializeAdminStoreBanner(StoreBanner $banner): array
    {
        return [
            'id' => (int) $banner->id,
            'title' => $banner->title,
            'image_path' => $banner->image_path,
            'image_url' => $this->resolveAdminImageUrl($banner->image_path),
            'image' => $this->resolveAdminImageUrl($banner->image_path),
            'placement' => $banner->placement,
            'store_section_id' => $banner->store_section_id !== null ? (int) $banner->store_section_id : null,
            'store_section_title' => $banner->storeSection?->title,
            'is_active' => (bool) ($banner->is_active ?? true),
            'sort_order' => (int) ($banner->sort_order ?? 0),
            'starts_at' => $banner->starts_at?->toIso8601String(),
            'ends_at' => $banner->ends_at?->toIso8601String(),
            'created_at' => $banner->created_at?->toIso8601String(),
        ];
    }

    private function serializeAdminStoreSection(StoreSection $section): array
    {
        return [
            'id' => (int) $section->id,
            'title' => $section->title,
            'subtitle' => $section->subtitle,
            'type' => StoreSection::toPublicType($section->type),
            'source_type' => StoreSection::inferSourceType($section->type, $section->source_type),
            'marketplace_category_id' => $section->marketplace_category_id !== null
                ? (int) $section->marketplace_category_id
                : null,
            'marketplace_category_name' => $section->marketplaceCategory?->name,
            'is_active' => (bool) ($section->is_active ?? true),
            'sort_order' => (int) ($section->sort_order ?? 0),
            'items_limit' => (int) ($section->items_limit ?? 0),
            'layout' => $section->layout,
            'manual_items_count' => (int) ($section->manual_items_count ?? 0),
            'created_at' => $section->created_at?->toIso8601String(),
        ];
    }

    private function countRestaurantsByBusinessModes(array $modes): int
    {
        if (!$this->restaurantsTableExists()) {
            return 0;
        }

        $normalized = collect($modes)
            ->map(fn ($mode) => $this->normalizeAdminBusinessMode($mode))
            ->unique()
            ->values()
            ->all();

        if (!$this->restaurantsTableHasColumn('business_mode')) {
            return in_array('restaurant', $normalized, true)
                ? Restaurant::query()->count()
                : 0;
        }

        return Restaurant::query()
            ->where(function (Builder $query) use ($normalized) {
                $nonRestaurantModes = array_values(array_filter(
                    $normalized,
                    fn (string $mode) => $mode !== 'restaurant'
                ));

                if (in_array('restaurant', $normalized, true)) {
                    $query->whereNull('business_mode')
                        ->orWhere('business_mode', '')
                        ->orWhere('business_mode', 'food')
                        ->orWhere('business_mode', 'restaurant');
                }

                if (!empty($nonRestaurantModes)) {
                    if (in_array('restaurant', $normalized, true)) {
                        $query->orWhereIn('business_mode', $nonRestaurantModes);
                    } else {
                        $query->whereIn('business_mode', $nonRestaurantModes);
                    }
                }
            })
            ->count();
    }

    private function adminTopStores(): array
    {
        if (!$this->restaurantsTableExists()) {
            return [];
        }

        $selectColumns = ['id', 'name'];
        if ($this->restaurantsTableHasColumn('business_mode')) {
            $selectColumns[] = 'business_mode';
        }
        if ($this->restaurantsTableHasColumn('is_active')) {
            $selectColumns[] = 'is_active';
        }
        if ($this->restaurantsTableHasColumn('created_at')) {
            $selectColumns[] = 'created_at';
        }

        $itemCounts = [];
        if ($this->itemsTableExists() && Schema::hasColumn('items', 'restaurant_id')) {
            $itemCounts = DB::table('items')
                ->selectRaw('restaurant_id, COUNT(*) as aggregate')
                ->whereNotNull('restaurant_id')
                ->groupBy('restaurant_id')
                ->pluck('aggregate', 'restaurant_id')
                ->map(fn ($value) => (int) $value)
                ->all();
        }

        $orderCounts = [];
        if ($this->ordersTableExists() && Schema::hasColumn('orders', 'restaurant_id')) {
            $orderCounts = DB::table('orders')
                ->selectRaw('restaurant_id, COUNT(*) as aggregate')
                ->whereNotNull('restaurant_id')
                ->groupBy('restaurant_id')
                ->pluck('aggregate', 'restaurant_id')
                ->map(fn ($value) => (int) $value)
                ->all();
        }

        $rows = Restaurant::query()
            ->select($selectColumns)
            ->get()
            ->map(function (Restaurant $restaurant) use ($itemCounts, $orderCounts) {
                $restaurantId = (int) $restaurant->id;

                return [
                    'id' => $restaurantId,
                    'name' => $restaurant->name,
                    'business_mode' => $this->normalizeAdminBusinessMode($restaurant->business_mode),
                    'is_active' => (bool) ($restaurant->is_active ?? false),
                    'orders_count' => (int) ($orderCounts[$restaurantId] ?? 0),
                    'items_count' => (int) ($itemCounts[$restaurantId] ?? 0),
                    'created_at' => $restaurant->created_at?->toIso8601String(),
                ];
            })
            ->all();

        usort($rows, function (array $left, array $right) {
            $orderCompare = $right['orders_count'] <=> $left['orders_count'];
            if ($orderCompare !== 0) {
                return $orderCompare;
            }

            $itemCompare = $right['items_count'] <=> $left['items_count'];
            if ($itemCompare !== 0) {
                return $itemCompare;
            }

            return strcmp((string) ($right['created_at'] ?? ''), (string) ($left['created_at'] ?? ''));
        });

        return array_slice($rows, 0, 5);
    }

    private function resolveAdminImageUrl(?string $path): ?string
    {
        return app(PublicMediaStorage::class)->publicUrl($path);
    }

    private function guardAdmin(Request $request)
    {
        $user = $request->user();

        if (!$user || !in_array((string) $user->role, ['admin', 'super_admin'], true)) {
            return response()->json([
                'message' => 'Unauthorized',
            ], 403);
        }

        return null;
    }

    private function transformRestaurant(Restaurant $restaurant): array
    {
        $restaurant->loadMissing(['users' => function ($query) {
            $query->select('id', 'restaurant_id', 'name', 'email', 'role')
                ->orderByRaw("CASE WHEN role = 'owner' THEN 0 ELSE 1 END")
                ->orderBy('id');
        }]);

        $owner = $restaurant->users->first();
        $subscription = $this->transformRestaurantSubscription($restaurant);

        $isFeatured = $this->restaurantsTableHasColumn('is_featured')
            ? (bool) $restaurant->is_featured
            : false;
        $isSponsored = $this->restaurantsTableHasColumn('is_sponsored')
            ? (bool) $restaurant->is_sponsored
            : false;
        $listingPriority = $this->restaurantsTableHasColumn('listing_priority')
            ? (int) ($restaurant->listing_priority ?? 0)
            : 0;
        $featuredUntil = $this->restaurantsTableHasColumn('featured_until')
            ? ($restaurant->featured_until?->toIso8601String())
            : null;
        $sponsoredUntil = $this->restaurantsTableHasColumn('sponsored_until')
            ? ($restaurant->sponsored_until?->toIso8601String())
            : null;

        return array_merge([
            'id' => $restaurant->id,
            'name' => $restaurant->name,
            'owner_name' => $owner?->name ?? 'Unassigned',
            'owner_email' => $owner?->email,
            'is_verified' => $this->restaurantsTableHasColumn('is_verified')
                ? (bool) $restaurant->is_verified
                : false,
            'created_at' => $restaurant->created_at,
            'orders_count' => $this->ordersTableExists()
                ? Order::query()->where('restaurant_id', $restaurant->id)->count()
                : 0,
            'slug' => $restaurant->slug ?? null,
            'email' => $restaurant->email ?? null,
            'phone' => $restaurant->phone ?? null,
            'is_active' => $this->restaurantsTableHasColumn('is_active')
                ? (bool) $restaurant->is_active
                : true,
            'plan' => $this->restaurantsTableHasColumn('plan')
                ? ($restaurant->plan ?: 'free')
                : 'free',
            'users_count' => $this->usersTableExists()
                ? User::query()->where('restaurant_id', $restaurant->id)->count()
                : 0,
            'currency' => $this->resolveRestaurantCurrencyCode((int) $restaurant->id),
            'revenue' => $this->calculateRestaurantRevenue((int) $restaurant->id),
            'subscription' => $subscription,
            'current_plan' => $subscription['plan'] ?? null,
            'subscription_status' => $subscription['status'] ?? 'none',
            'subscription_start' => $subscription['start_date'] ?? null,
            'subscription_end' => $subscription['end_date'] ?? null,
            'payment_status' => $subscription['payment_status'] ?? null,

            // Marketplace flags — raw values + computed active states.
            // Active states are centralised on the Restaurant model so
            // Super Admin and the public endpoint always agree.
            'is_featured' => $isFeatured,
            'is_sponsored' => $isSponsored,
            'listing_priority' => $listingPriority,
            'featured_until' => $featuredUntil,
            'sponsored_until' => $sponsoredUntil,
            'featured_active' => $restaurant->isFeaturedActive(),
            'sponsored_active' => $restaurant->isSponsoredActive(),

            'approval_status' => $this->restaurantsTableHasColumn('approval_status')
                ? (string) ($restaurant->approval_status ?? 'approved')
                : 'approved',

            'feature_overrides' => $this->filterFeatureOverridesForResponse($restaurant),

            // Phase 1 listing display data.
            'price_level' => $this->restaurantsTableHasColumn('price_level')
                ? ($restaurant->price_level !== null ? (int) $restaurant->price_level : null)
                : null,
            'marketplace_tags' => $this->restaurantsTableHasColumn('marketplace_tags')
                ? (is_array($restaurant->marketplace_tags) ? $restaurant->marketplace_tags : [])
                : [],
            'discount_percent' => $this->restaurantsTableHasColumn('discount_percent')
                ? ($restaurant->discount_percent !== null ? (int) $restaurant->discount_percent : null)
                : null,
            'promo_label' => $this->restaurantsTableHasColumn('promo_label')
                ? ($restaurant->promo_label ?? null)
                : null,
            'has_free_delivery' => $this->restaurantsTableHasColumn('has_free_delivery')
                ? (bool) ($restaurant->has_free_delivery ?? false)
                : false,
            'commission_percentage' => $this->restaurantsTableHasColumn('commission_percentage')
                ? ($restaurant->commission_percentage !== null ? (float) $restaurant->commission_percentage : null)
                : null,

            // Phase 2 — read-only rating summary (admin view).
            'rating' => $this->restaurantsTableHasColumn('rating')
                ? ($restaurant->rating !== null ? (float) $restaurant->rating : null)
                : null,
            'reviews_count' => $this->restaurantsTableHasColumn('reviews_count')
                ? (int) ($restaurant->reviews_count ?? 0)
                : 0,
        ], $this->readBusinessModeFieldsForResponse($restaurant));
    }

    private function transformRestaurantSubscription(Restaurant $restaurant): ?array
    {
        if (!Schema::hasTable('subscriptions') || !Schema::hasTable('plans')) {
            return null;
        }

        $subscription = Subscription::query()
            ->with('plan')
            ->where('restaurant_id', $restaurant->id)
            ->orderByDesc('end_date')
            ->orderByDesc('created_at')
            ->first();

        if (!$subscription) {
            return null;
        }

        $status = $subscription->status === 'active' && $subscription->end_date > Carbon::now()
            ? 'active'
            : 'expired';

        return [
            'id' => $subscription->id,
            'plan_id' => $subscription->plan_id,
            'start_date' => $subscription->start_date,
            'end_date' => $subscription->end_date,
            'status' => $status,
            'auto_renew' => (bool) ($subscription->auto_renew ?? false),
            'payment_provider' => $subscription->payment_provider,
            'payment_status' => $subscription->payment_status,
            'reminder_before_days' => (int) ($subscription->reminder_before_days ?? 3),
            'plan' => $subscription->plan ? [
                'id' => $subscription->plan->id,
                'name' => $subscription->plan->name,
                'price' => (float) $subscription->plan->price,
                'currency' => $this->fallbackCurrencyCode(),
                'duration_days' => (int) $subscription->plan->duration_days,
                'features' => is_array($subscription->plan->features)
                    ? $subscription->plan->features
                    : [],
                'is_active' => (bool) $subscription->plan->is_active,
            ] : null,
        ];
    }

    private function restaurantAttributesFromPayload(array $payload, bool $creating = false): array
    {
        $attributes = [
            'name' => trim((string) $payload['name']),
        ];

        if ($this->restaurantsTableHasColumn('email')) {
            $email = $this->normalizeEmail($payload['email'] ?? null);
            $attributes['email'] = $email !== '' ? $email : null;
        }

        if ($this->restaurantsTableHasColumn('phone')) {
            $phone = trim((string) ($payload['phone'] ?? ''));
            $attributes['phone'] = $phone !== '' ? $phone : null;
        }

        if ($this->restaurantsTableHasColumn('plan') && ($creating || array_key_exists('plan', $payload))) {
            $attributes['plan'] = $payload['plan'] ?? 'free';
        }

        if ($this->restaurantsTableHasColumn('is_active') && ($creating || array_key_exists('is_active', $payload))) {
            $attributes['is_active'] = array_key_exists('is_active', $payload)
                ? (bool) $payload['is_active']
                : true;
        }

        if ($this->restaurantsTableHasColumn('is_verified') && ($creating || array_key_exists('is_verified', $payload))) {
            $attributes['is_verified'] = array_key_exists('is_verified', $payload)
                ? (bool) $payload['is_verified']
                : false;
        }

        // Marketplace flags — only persisted via the Super Admin
        // endpoints. Owners can never reach this code path because
        // the only callers (storeRestaurant / updateRestaurant /
        // updateMarketplaceFlags) are gated behind guardAdmin().
        foreach ([
            'is_featured' => false,
            'is_sponsored' => false,
            'listing_priority' => 0,
        ] as $column => $default) {
            if (
                $this->restaurantsTableHasColumn($column)
                && ($creating || array_key_exists($column, $payload))
            ) {
                $attributes[$column] = array_key_exists($column, $payload)
                    ? ($column === 'listing_priority'
                        ? (int) $payload[$column]
                        : (bool) $payload[$column])
                    : $default;
            }
        }

        foreach (['featured_until', 'sponsored_until'] as $column) {
            if (
                $this->restaurantsTableHasColumn($column)
                && array_key_exists($column, $payload)
            ) {
                $raw = $payload[$column];
                $attributes[$column] = $this->normalizeNullableDatetime($raw);
            }
        }

        // Phase 1 listing display data — schema-guarded, admin-only.
        if ($this->restaurantsTableHasColumn('price_level') && array_key_exists('price_level', $payload)) {
            $raw = $payload['price_level'];
            $attributes['price_level'] = ($raw !== null && $raw !== '')
                ? (int) max(1, min(4, (int) $raw))
                : null;
        }

        if ($this->restaurantsTableHasColumn('marketplace_tags') && array_key_exists('marketplace_tags', $payload)) {
            $tags = $payload['marketplace_tags'];
            if ($tags === null || $tags === [] || $tags === '') {
                $attributes['marketplace_tags'] = null;
            } elseif (is_array($tags)) {
                $normalized = collect($tags)
                    ->map(fn ($t) => trim((string) $t))
                    ->filter(fn ($t) => $t !== '')
                    ->unique()
                    ->values()
                    ->take(10)
                    ->all();
                $attributes['marketplace_tags'] = $normalized !== [] ? $normalized : null;
            }
        }

        if ($this->restaurantsTableHasColumn('discount_percent') && array_key_exists('discount_percent', $payload)) {
            $raw = $payload['discount_percent'];
            $attributes['discount_percent'] = ($raw !== null && $raw !== '')
                ? (int) max(0, min(100, (int) $raw))
                : null;
        }

        if ($this->restaurantsTableHasColumn('promo_label') && array_key_exists('promo_label', $payload)) {
            $val = trim((string) ($payload['promo_label'] ?? ''));
            $attributes['promo_label'] = $val !== '' ? $val : null;
        }

        if ($this->restaurantsTableHasColumn('has_free_delivery') && ($creating || array_key_exists('has_free_delivery', $payload))) {
            $attributes['has_free_delivery'] = array_key_exists('has_free_delivery', $payload)
                ? (bool) $payload['has_free_delivery']
                : false;
        }

        if ($this->restaurantsTableHasColumn('feature_overrides') && array_key_exists('feature_overrides', $payload)) {
            $attributes['feature_overrides'] = $this->normalizeFeatureOverridesValue($payload['feature_overrides']);
        }

        if ($this->restaurantsTableHasColumn('commission_percentage') && array_key_exists('commission_percentage', $payload)) {
            $raw = $payload['commission_percentage'];
            $attributes['commission_percentage'] = ($raw !== null && $raw !== '')
                ? round(max(0, min(100, (float) $raw)), 2)
                : null;
        }

        return $attributes;
    }

    /**
     * Append marketplace-flag validation to a rules array. Each
     * entry is schema-guarded so environments that haven't run the
     * marketplace migration yet continue to accept legacy payloads.
     */
    private function addMarketplaceRules(array &$rules): void
    {
        if ($this->restaurantsTableHasColumn('is_featured')) {
            $rules['is_featured'] = ['nullable', 'boolean'];
        }

        if ($this->restaurantsTableHasColumn('is_sponsored')) {
            $rules['is_sponsored'] = ['nullable', 'boolean'];
        }

        if ($this->restaurantsTableHasColumn('listing_priority')) {
            $rules['listing_priority'] = ['nullable', 'integer', 'min:-1000', 'max:1000'];
        }

        if ($this->restaurantsTableHasColumn('featured_until')) {
            $rules['featured_until'] = ['nullable', 'date'];
        }

        if ($this->restaurantsTableHasColumn('sponsored_until')) {
            $rules['sponsored_until'] = ['nullable', 'date'];
        }
    }

    /**
     * Phase 1 listing data validation rules — schema-guarded so environments
     * that haven't run the migration yet silently drop the unknown keys.
     */
    private function addListingDataRules(array &$rules): void
    {
        if ($this->restaurantsTableHasColumn('price_level')) {
            $rules['price_level'] = ['nullable', 'integer', 'min:1', 'max:4'];
        }

        if ($this->restaurantsTableHasColumn('marketplace_tags')) {
            $rules['marketplace_tags'] = ['nullable', 'array', 'max:10'];
            $rules['marketplace_tags.*'] = ['nullable', 'string', 'max:60'];
        }

        if ($this->restaurantsTableHasColumn('discount_percent')) {
            $rules['discount_percent'] = ['nullable', 'integer', 'min:0', 'max:100'];
        }

        if ($this->restaurantsTableHasColumn('promo_label')) {
            $rules['promo_label'] = ['nullable', 'string', 'max:120'];
        }

        if ($this->restaurantsTableHasColumn('has_free_delivery')) {
            $rules['has_free_delivery'] = ['nullable', 'boolean'];
        }
    }

    private function addFeatureOverrideRules(array &$rules): void
    {
        if (! $this->restaurantsTableHasColumn('feature_overrides')) {
            return;
        }

        $rules['feature_overrides'] = ['nullable', 'array'];
        foreach (Restaurant::PRODUCT_PLAN_FLAG_KEYS as $k) {
            $rules['feature_overrides.'.$k] = ['nullable', 'boolean'];
        }
    }

    private function normalizeFeatureOverridesValue(mixed $value): ?array
    {
        if ($value === null) {
            return null;
        }

        if (! is_array($value)) {
            return null;
        }

        $out = [];
        foreach (Restaurant::PRODUCT_PLAN_FLAG_KEYS as $k) {
            if (array_key_exists($k, $value)) {
                if ($value[$k] === null) {
                    continue;
                }
                $out[$k] = (bool) $value[$k];
            }
        }

        return $out === [] ? null : $out;
    }

    /**
     * Coerce '', null, or user input into either null or a Carbon-
     * parseable datetime string. Bad input falls back to null so
     * marketplace expiry columns never end up in a half-broken
     * state.
     */
    private function normalizeNullableDatetime($value): ?string
    {
        if ($value === null || $value === '' || $value === false) {
            return null;
        }

        try {
            return Carbon::parse($value)->toDateTimeString();
        } catch (\Throwable $e) {
            return null;
        }
    }

    /**
     * Dedicated Super Admin endpoint for updating the marketplace
     * flags of a single restaurant. Intentionally separate from
     * `updateRestaurant` so the admin UI can ship narrow, purpose-
     * built actions (e.g. a "make sponsored" toggle) without
     * rebuilding the full restaurant payload.
     */
    public function updateMarketplaceFlags(Request $request, $id)
    {
        $guard = $this->guardAdmin($request);

        if ($guard) {
            return $guard;
        }

        $restaurant = Restaurant::query()->findOrFail($id);

        $rules = [];
        $this->addMarketplaceRules($rules);

        if ($this->restaurantsTableHasColumn('is_verified')) {
            $rules['is_verified'] = ['nullable', 'boolean'];
        }

        $validated = $request->validate($rules);

        $attributes = [];

        foreach (
            ['is_featured', 'is_sponsored', 'listing_priority', 'is_verified']
            as $column
        ) {
            if (
                $this->restaurantsTableHasColumn($column)
                && array_key_exists($column, $validated)
            ) {
                $attributes[$column] = $column === 'listing_priority'
                    ? (int) $validated[$column]
                    : (bool) $validated[$column];
            }
        }

        foreach (['featured_until', 'sponsored_until'] as $column) {
            if (
                $this->restaurantsTableHasColumn($column)
                && array_key_exists($column, $validated)
            ) {
                $attributes[$column] = $this->normalizeNullableDatetime($validated[$column]);
            }
        }

        if (!empty($attributes)) {
            $restaurant->update($attributes);
        }

        return response()->json([
            'success' => true,
            'message' => 'Marketplace flags updated successfully.',
            'restaurant' => $this->transformRestaurant($restaurant->fresh()),
        ]);
    }

    /**
     * Super Admin — per-business product feature flags (highest priority over plan).
     * Accepts a partial `feature_overrides` object; omitted keys are unchanged.
     * Set a key to `null` in JSON to remove that override. `feature_overrides: null`
     * clears all overrides.
     */
    public function updateRestaurantFeatureOverrides(Request $request, $id)
    {
        $guard = $this->guardAdmin($request);
        if ($guard) {
            return $guard;
        }

        if (! $this->restaurantsTableHasColumn('feature_overrides')) {
            return response()->json([
                'message' => 'Feature overrides are not available on this server.',
            ], 400);
        }

        $restaurant = Restaurant::query()->findOrFail($id);

        $rules = [
            'feature_overrides' => ['nullable', 'array'],
        ];
        foreach (Restaurant::PRODUCT_PLAN_FLAG_KEYS as $k) {
            $rules['feature_overrides.'.$k] = ['nullable', 'boolean'];
        }

        $validated = $request->validate($rules);

        if (! $request->has('feature_overrides')) {
            return response()->json([
                'message' => 'The feature_overrides field is required.',
            ], 422);
        }

        if ($validated['feature_overrides'] === null) {
            $restaurant->update(['feature_overrides' => null]);
        } else {
            $incoming = $validated['feature_overrides'];
            $current = is_array($restaurant->feature_overrides) ? $restaurant->feature_overrides : [];
            foreach (Restaurant::PRODUCT_PLAN_FLAG_KEYS as $k) {
                if (! array_key_exists($k, $incoming)) {
                    continue;
                }
                if ($incoming[$k] === null) {
                    unset($current[$k]);
                } else {
                    $current[$k] = (bool) $incoming[$k];
                }
            }
            $next = $this->normalizeFeatureOverridesValue($current);
            $restaurant->update(['feature_overrides' => $next]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Feature overrides updated successfully.',
            'restaurant' => $this->transformRestaurant($restaurant->fresh()),
        ]);
    }

    private function filterFeatureOverridesForResponse(Restaurant $restaurant): ?array
    {
        if (! $this->restaurantsTableHasColumn('feature_overrides')) {
            return null;
        }

        $raw = $restaurant->feature_overrides;
        if (! is_array($raw) || $raw === []) {
            return null;
        }

        $out = [];
        foreach (Restaurant::PRODUCT_PLAN_FLAG_KEYS as $k) {
            if (array_key_exists($k, $raw)) {
                $out[$k] = (bool) $raw[$k];
            }
        }

        return $out === [] ? null : $out;
    }

    private function prepareRestaurantSlug(?string $slug, string $name, ?int $ignoreId = null): string
    {
        $baseSlug = Str::slug(trim((string) ($slug ?: $name)));
        $baseSlug = $baseSlug !== '' ? $baseSlug : 'restaurant';
        $candidate = $baseSlug;
        $counter = 1;

        while ($this->restaurantSlugExists($candidate, $ignoreId)) {
            $candidate = $baseSlug . '-' . $counter;
            $counter++;
        }

        return $candidate;
    }

    private function restaurantSlugExists(string $slug, ?int $ignoreId = null): bool
    {
        $query = Restaurant::query()->where('slug', $slug);

        if ($ignoreId) {
            $query->whereKeyNot($ignoreId);
        }

        return $query->exists();
    }

    private function restaurantOwner(Restaurant $restaurant): ?User
    {
        if (!$this->usersTableExists() || !Schema::hasColumn('users', 'restaurant_id')) {
            return null;
        }

        return User::query()
    ->where('restaurant_id', $restaurant->id)
    ->orderByRaw("CASE WHEN role = 'owner' THEN 0 ELSE 1 END")
    ->orderBy('id')
    ->first();
    }

    private function restaurantUserByEmail(Restaurant $restaurant, ?string $email): ?User
    {
        if (
            !$this->usersTableExists() ||
            !Schema::hasColumn('users', 'restaurant_id') ||
            !Schema::hasColumn('users', 'email')
        ) {
            return null;
        }

        $normalizedEmail = $this->normalizeEmail($email);

        if ($normalizedEmail === '') {
            return null;
        }

        return User::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereRaw('LOWER(email) = ?', [Str::lower($normalizedEmail)])
            ->orderByRaw("CASE WHEN role = 'owner' THEN 0 ELSE 1 END")
            ->orderBy('id')
            ->first();
    }

    private function ensureRestaurantSettings(Restaurant $restaurant): void
    {
        if (!Schema::hasTable('settings') || !Schema::hasColumn('settings', 'restaurant_id')) {
            return;
        }

        if (Setting::query()->where('restaurant_id', $restaurant->id)->exists()) {
            return;
        }

        $settings = new Setting();
        $settings->forceFill($this->settingsDefaultsForRestaurant($restaurant));
        $settings->save();
    }

    private function settingsDefaultsForRestaurant(Restaurant $restaurant): array
    {
        $defaults = [
            'restaurant_id' => $restaurant->id,
            'name' => $restaurant->name,
            'restaurant_name' => $restaurant->name,
            'email' => $restaurant->email ?? null,
            'phone' => $restaurant->phone ?? null,
            'address' => null,
            'brand_name' => $restaurant->name,
            'description' => null,
            'primary_color' => '#14B8A6',
            'secondary_color' => '#0F172A',
            'accepts_orders' => true,
            'enable_delivery' => true,
            'enable_pickup' => true,
            'enable_table_order' => true,
            'use_schedule' => false,
            'min_order' => 0,
            'delivery_fee' => 0,
            'delivery_time' => 30,
            'cash' => true,
            'whish_money' => false,
            'monty_pay' => false,
            'montypay_enabled' => false,
            'montypay_merchant_id' => null,
            'montypay_api_key' => null,
            'montypay_webhook_secret' => null,
            'card_ready' => false,
        ];

        return collect($defaults)
            ->filter(fn ($value, $column) => Schema::hasColumn('settings', $column))
            ->all();
    }

    private function normalizeEmail(?string $email): string
    {
        return Str::lower(trim((string) $email));
    }

    /**
     * Platform revenue: sum of `total` for the same orders used in `fulfilmentRevenueStats()`
     * (fulfilled / paid-fallback — see that method).
     */
    private function calculateRevenue(): float
    {
        return $this->fulfilmentRevenueStats()['revenue'];
    }

    /**
     * Per-tenant revenue: same fulfillment rules as platform `total_revenue`.
     */
    private function calculateRestaurantRevenue(int $restaurantId): float
    {
        return $this->fulfilmentRevenueStatsForRestaurant($restaurantId)['revenue'];
    }

    /**
     * @return array{revenue: float, fulfilled_count: int}
     */
    private function fulfilmentRevenueStats(): array
    {
        if (! $this->ordersTableExists() || ! $this->ordersTableHasColumn('total')) {
            return [
                'revenue' => 0.0,
                'fulfilled_count' => 0,
                'revenue_by_currency' => [],
                'fulfilled_by_currency' => [],
            ];
        }

        $metrics = $this->collectOrderMetricsByCurrency($this->fulfilmentOrderBaseQuery());

        return [
            'revenue' => (float) $metrics['total'],
            'fulfilled_count' => (int) $metrics['count'],
            'revenue_by_currency' => $metrics['totals_by_currency'],
            'fulfilled_by_currency' => $metrics['counts_by_currency'],
        ];
    }

    /**
     * @return array{revenue: float, fulfilled_count: int}
     */
    private function fulfilmentRevenueStatsForRestaurant(int $restaurantId): array
    {
        if (! $this->ordersTableExists() || ! $this->ordersTableHasColumn('total')) {
            return ['revenue' => 0.0, 'fulfilled_count' => 0];
        }

        $query = $this->fulfilmentOrderBaseQuery()->where('restaurant_id', $restaurantId);

        $revenue = round((float) (clone $query)->sum('total'), 2);
        $fulfilledCount = (int) (clone $query)->count();

        return [
            'revenue' => $revenue,
            'fulfilled_count' => $fulfilledCount,
        ];
    }

    /**
     * Aggregates order totals and counts by effective currency without conversion.
     *
     * @return array{
     *   count:int,
     *   total:float,
     *   totals_by_currency:array<int,array{currency:string,total:float}>,
     *   counts_by_currency:array<string,int>
     * }
     */
    private function collectOrderMetricsByCurrency(Builder $query): array
    {
        $orders = (clone $query)
            ->select(['id', 'restaurant_id', 'total'])
            ->get();

        if ($orders->isEmpty()) {
            return [
                'count' => 0,
                'total' => 0.0,
                'totals_by_currency' => [],
                'counts_by_currency' => [],
            ];
        }

        $orderIds = $orders->pluck('id')->filter()->values();
        $restaurantIds = $orders->pluck('restaurant_id')->filter()->unique()->values();

        $latestTransactions = collect();
        if (
            Schema::hasTable('payment_transactions')
            && Schema::hasColumn('payment_transactions', 'order_id')
            && Schema::hasColumn('payment_transactions', 'currency')
        ) {
            $latestTransactions = PaymentTransaction::query()
                ->whereIn('order_id', $orderIds)
                ->orderByDesc('id')
                ->get(['order_id', 'currency'])
                ->unique('order_id')
                ->keyBy('order_id');
        }

        $settingsByRestaurant = collect();
        if (Schema::hasTable('settings') && Schema::hasColumn('settings', 'restaurant_id')) {
            $settingsByRestaurant = Setting::query()
                ->whereIn('restaurant_id', $restaurantIds)
                ->get()
                ->keyBy('restaurant_id');
        }

        $totals = [];
        $counts = [];

        foreach ($orders as $order) {
            $orderId = (int) ($order->id ?? 0);
            $restaurantId = (int) ($order->restaurant_id ?? 0);
            $latestTransaction = $latestTransactions->get($orderId);
            $settings = $settingsByRestaurant->get($restaurantId);
            $currency = $this->resolveOrderCurrencyCode($order, $latestTransaction, $settings);

            $totals[$currency] = round((float) (($totals[$currency] ?? 0) + (float) ($order->total ?? 0)), 2);
            $counts[$currency] = (int) (($counts[$currency] ?? 0) + 1);
        }

        ksort($totals);

        $totalsByCurrency = collect($totals)
            ->map(fn ($total, $currency) => [
                'currency' => (string) $currency,
                'total' => round((float) $total, 2),
            ])
            ->values()
            ->all();

        return [
            'count' => (int) array_sum($counts),
            'total' => round((float) array_sum($totals), 2),
            'totals_by_currency' => $totalsByCurrency,
            'counts_by_currency' => $counts,
        ];
    }

    /**
     * Orders that count toward revenue and AOV:
     * - Prefer `status` in completed/delivered (fulfillment success).
     * - If there is no `status` column but `payment_status` exists, use `paid` only (legacy schema).
     */
    private function fulfilmentOrderBaseQuery(): Builder
    {
        if (! $this->ordersTableExists() || ! $this->ordersTableHasColumn('total')) {
            return Order::query()->whereRaw('0 = 1');
        }

        if ($this->ordersTableHasColumn('status')) {
            return Order::query()->whereIn('status', self::FULFILMENT_SUCCESS_STATUSES);
        }

        if ($this->ordersTableHasColumn('payment_status')) {
            return Order::query()->where('payment_status', 'paid');
        }

        return Order::query()->whereRaw('0 = 1');
    }

    private function countOrdersByStatuses(array $statuses): int
    {
        if (!$this->ordersTableHasColumn('status')) {
            return 0;
        }

        return Order::query()->whereIn('status', $statuses)->count();
    }

    /**
     * @return array{business_mode: ?string, store_type: ?string, store_type_custom: ?string}
     */
    private function readBusinessModeFieldsForResponse(Restaurant $restaurant): array
    {
        if (! $this->restaurantsTableHasColumn('business_mode')) {
            return [
                'business_mode' => null,
                'store_type' => null,
                'store_type_custom' => null,
            ];
        }

        $mode = $this->normalizeAdminBusinessMode($restaurant->getAttribute('business_mode'));

        if ($mode !== 'store') {
            return [
                'business_mode' => $mode,
                'store_type' => null,
                'store_type_custom' => null,
            ];
        }

        $st = null;
        if ($this->restaurantsTableHasColumn('store_type')) {
            $raw = $restaurant->getAttribute('store_type');
            if ($raw !== null && $raw !== '') {
                $candidate = strtolower(trim((string) $raw));
                $st = in_array($candidate, self::STORE_TYPES, true) ? $candidate : null;
            }
        }

        $custom = null;
        if ($st === 'other' && $this->restaurantsTableHasColumn('store_type_custom')) {
            $custom = $this->nullableTrimString($restaurant->getAttribute('store_type_custom'));
        }

        return [
            'business_mode' => $mode,
            'store_type' => $st,
            'store_type_custom' => $st === 'other' ? $custom : null,
        ];
    }

    private function addAdminBusinessModeRules(array &$rules, Request $request, ?Restaurant $existing, bool $creating): void
    {
        if ($this->restaurantsTableHasColumn('business_mode')) {
            $rules['business_mode'] = $creating
                ? ['required', 'string', Rule::in(self::ADMIN_BUSINESS_MODES)]
                : ['nullable', 'string', Rule::in(self::ADMIN_BUSINESS_MODES)];
        }

        if ($this->restaurantsTableHasColumn('store_type')) {
            if ($creating) {
                $rules['store_type'] = [
                    'nullable',
                    Rule::requiredIf(function () use ($request) {
                        return $this->normalizeAdminBusinessMode($request->input('business_mode')) === 'store';
                    }),
                    'string',
                    Rule::in(self::STORE_TYPES),
                ];
            } else {
                $rules['store_type'] = ['nullable', 'string', Rule::in(self::STORE_TYPES)];
            }
        }

        if ($this->restaurantsTableHasColumn('store_type_custom')) {
            $rules['store_type_custom'] = [
                'nullable',
                'string',
                'max:200',
                Rule::requiredIf(function () use ($request, $existing) {
                    $mode = $request->has('business_mode')
                        ? $this->normalizeAdminBusinessMode($request->input('business_mode'))
                        : $this->normalizeAdminBusinessMode($existing?->getAttribute('business_mode'));
                    if ($mode !== 'store') {
                        return false;
                    }

                    return $request->input('store_type') === 'other';
                }),
            ];
        }
    }

    private function mergeAdminBusinessModeIntoAttributes(array &$attributes, array $validated, ?Restaurant $existing, bool $creating): void
    {
        if (! $this->restaurantsTableHasColumn('business_mode')) {
            return;
        }

        $touched = $creating
            || array_key_exists('business_mode', $validated)
            || array_key_exists('store_type', $validated)
            || array_key_exists('store_type_custom', $validated);

        if (! $touched) {
            return;
        }

        $effective = $this->resolveEffectiveAdminBusinessMode($validated, $existing, $creating);

        if ($creating || array_key_exists('business_mode', $validated)) {
            $attributes['business_mode'] = $effective;
        }

        if ($effective !== 'store') {
            if ($this->restaurantsTableHasColumn('store_type')) {
                $attributes['store_type'] = null;
            }
            if ($this->restaurantsTableHasColumn('store_type_custom')) {
                $attributes['store_type_custom'] = null;
            }

            return;
        }

        if (! $this->restaurantsTableHasColumn('store_type')) {
            return;
        }

        $st = array_key_exists('store_type', $validated)
            ? $this->normalizeStoreTypeInput($validated['store_type'] ?? null)
            : $this->normalizeStoreTypeInput($existing?->getAttribute('store_type'));

        $attributes['store_type'] = $st;

        if (! $this->restaurantsTableHasColumn('store_type_custom')) {
            return;
        }

        if ($st === 'other') {
            $attributes['store_type_custom'] = array_key_exists('store_type_custom', $validated)
                ? $this->nullableTrimString($validated['store_type_custom'] ?? null)
                : $this->nullableTrimString($existing?->getAttribute('store_type_custom'));
        } else {
            $attributes['store_type_custom'] = null;
        }
    }

    private function resolveEffectiveAdminBusinessMode(array $validated, ?Restaurant $existing, bool $creating): string
    {
        if ($creating) {
            return $this->normalizeAdminBusinessMode($validated['business_mode'] ?? null);
        }

        if (array_key_exists('business_mode', $validated)) {
            return $this->normalizeAdminBusinessMode($validated['business_mode']);
        }

        return $this->normalizeAdminBusinessMode($existing?->getAttribute('business_mode'));
    }

    /**
     * Normalize DB / request values to one of self::ADMIN_BUSINESS_MODES (default restaurant).
     */
    private function normalizeAdminBusinessMode(mixed $value): string
    {
        $raw = strtolower(trim((string) ($value ?? '')));
        if ($raw === 'food' || $raw === 'restaurant' || $raw === '') {
            return 'restaurant';
        }
        if (in_array($raw, ['grocery', 'store', 'hybrid'], true)) {
            return $raw;
        }

        return 'restaurant';
    }

    private function normalizeStoreTypeInput(mixed $value): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }
        $candidate = strtolower(trim((string) $value));

        return in_array($candidate, self::STORE_TYPES, true) ? $candidate : null;
    }

    private function nullableTrimString(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }
        $s = trim((string) $value);

        return $s === '' ? null : $s;
    }

    private function restaurantsTableExists(): bool
    {
        return Schema::hasTable('restaurants');
    }

    private function usersTableExists(): bool
    {
        return Schema::hasTable('users');
    }

    private function ordersTableExists(): bool
    {
        return Schema::hasTable('orders');
    }

    private function customersTableExists(): bool
    {
        return Schema::hasTable('customers');
    }

    private function itemsTableExists(): bool
    {
        return Schema::hasTable('items');
    }

    private function restaurantsTableHasColumn(string $column): bool
    {
        return $this->restaurantsTableExists() && Schema::hasColumn('restaurants', $column);
    }

    private function ordersTableHasColumn(string $column): bool
    {
        return $this->ordersTableExists() && Schema::hasColumn('orders', $column);
    }
}
