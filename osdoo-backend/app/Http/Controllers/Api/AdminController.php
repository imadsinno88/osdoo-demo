<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Order;
use App\Models\Restaurant;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AdminController extends Controller
{
    public function summary(Request $request)
    {
        $guard = $this->guardAdmin($request);

        if ($guard) {
            return $guard;
        }

        return response()->json([
            'total_restaurants' => $this->restaurantsTableExists()
                ? Restaurant::query()->count()
                : 0,
            'active_restaurants' => $this->restaurantsTableHasColumn('is_active')
                ? Restaurant::query()->where('is_active', true)->count()
                : 0,
            'total_users' => $this->usersTableExists()
                ? User::query()->count()
                : 0,
            'total_orders' => $this->ordersTableExists()
                ? Order::query()->count()
                : 0,
            'total_revenue' => $this->calculateRevenue(),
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

        $completedOrders = $this->ordersTableHasColumn('status')
            ? Order::query()->whereIn('status', ['completed', 'delivered'])->count()
            : 0;

        $totalRevenue = $this->calculateRevenue();

        return response()->json([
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
            'completed_orders' => $completedOrders,
            'cancelled_orders' => $this->countOrdersByStatuses(['cancelled', 'canceled']),
            'total_revenue' => $totalRevenue,
            'average_order_value' => $completedOrders > 0
                ? round($totalRevenue / $completedOrders, 2)
                : 0,
        ]);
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

        $restaurants = $query->get()->map(function (Restaurant $restaurant) {
            $owner = $restaurant->users->first();

            return [
                'id' => $restaurant->id,
                'name' => $restaurant->name,
                'owner_name' => $owner?->name ?? 'Unassigned',
                'owner_email' => $owner?->email,
                'is_verified' => $this->restaurantsTableHasColumn('is_verified')
                    ? (bool) $restaurant->is_verified
                    : false,
                'created_at' => $restaurant->created_at,
                'orders_count' => (int) ($restaurant->orders_count ?? 0),
                'slug' => $restaurant->slug ?? null,
                'email' => $restaurant->email ?? null,
                'phone' => $restaurant->phone ?? null,
                'is_active' => $this->restaurantsTableHasColumn('is_active')
                    ? (bool) $restaurant->is_active
                    : true,
                'plan' => $this->restaurantsTableHasColumn('plan')
                    ? ($restaurant->plan ?: 'free')
                    : 'free',
                'users_count' => (int) ($restaurant->users_count ?? 0),
                'revenue' => $this->calculateRestaurantRevenue((int) $restaurant->id),
            ];
        })->values();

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
            'owner_name' => ['nullable', 'string', 'max:255'],
            'owner_email' => ['nullable', 'email', 'max:255', Rule::unique('users', 'email')],
            'owner_password' => ['nullable', 'string', 'min:8'],
        ];

        if ($this->restaurantsTableHasColumn('slug')) {
            $rules['slug'] = ['nullable', 'string', 'max:255', Rule::unique('restaurants', 'slug')];
        }

        if ($this->restaurantsTableHasColumn('email')) {
            $rules['email'] = ['nullable', 'email', 'max:255'];
        }

        if ($this->restaurantsTableHasColumn('phone')) {
            $rules['phone'] = ['nullable', 'string', 'max:50'];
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

        $validated = $request->validate($rules);

        if (!empty($validated['owner_email']) && empty($validated['owner_password'])) {
            return response()->json([
                'message' => 'Owner password is required when creating an owner account.',
                'errors' => [
                    'owner_password' => ['Owner password is required when creating an owner account.'],
                ],
            ], 422);
        }

        if (!empty($validated['owner_email']) && empty($validated['owner_name'])) {
            return response()->json([
                'message' => 'Owner name is required when creating an owner account.',
                'errors' => [
                    'owner_name' => ['Owner name is required when creating an owner account.'],
                ],
            ], 422);
        }

        $restaurant = DB::transaction(function () use ($validated) {
            $attributes = $this->restaurantAttributesFromPayload($validated, true);

            if ($this->restaurantsTableHasColumn('slug')) {
                $attributes['slug'] = $this->prepareRestaurantSlug(
                    $validated['slug'] ?? null,
                    $validated['name']
                );
            }

            $restaurant = Restaurant::query()->create($attributes);

            $this->ensureRestaurantSettings($restaurant);

            if (!empty($validated['owner_email'])) {
                User::query()->create([
                    'restaurant_id' => $restaurant->id,
                    'name' => trim($validated['owner_name']),
                    'email' => $this->normalizeEmail($validated['owner_email']),
                    'password' => Hash::make($validated['owner_password']),
                    'role' => 'owner',
                ]);
            }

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

        if ($this->restaurantsTableHasColumn('plan')) {
            $rules['plan'] = ['nullable', 'string', 'in:free,pro,premium'];
        }

        if ($this->restaurantsTableHasColumn('is_active')) {
            $rules['is_active'] = ['nullable', 'boolean'];
        }

        if ($this->restaurantsTableHasColumn('is_verified')) {
            $rules['is_verified'] = ['nullable', 'boolean'];
        }

        $validated = $request->validate($rules);

        $restaurant = DB::transaction(function () use ($restaurant, $validated) {
            $attributes = $this->restaurantAttributesFromPayload($validated);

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

    public function updateRestaurantPlan(Request $request, $id)
    {
        $guard = $this->guardAdmin($request);

        if ($guard) {
            return $guard;
        }

        $restaurant = Restaurant::query()->findOrFail($id);

        if (!$this->restaurantsTableHasColumn('plan')) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant plan management is not available.',
                'restaurant' => $this->transformRestaurant($restaurant),
            ], 422);
        }

        $validated = $request->validate([
            'plan' => 'required|string|in:free,pro,premium',
        ]);

        $restaurant->update([
            'plan' => $validated['plan'],
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Restaurant plan updated successfully.',
            'restaurant' => $this->transformRestaurant($restaurant->fresh()),
        ]);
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

        return [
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
            'revenue' => $this->calculateRestaurantRevenue((int) $restaurant->id),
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

        return $attributes;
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

    private function calculateRevenue(): float
    {
        if (!$this->ordersTableExists() || !$this->ordersTableHasColumn('total')) {
            return 0.0;
        }

        $query = Order::query();

        if ($this->ordersTableHasColumn('status') && $this->ordersTableHasColumn('payment_status')) {
            $query->where(function ($query) {
                $query->whereIn('status', ['completed', 'delivered'])
                    ->orWhere('payment_status', 'paid');
            });
        } elseif ($this->ordersTableHasColumn('status')) {
            $query->whereIn('status', ['completed', 'delivered']);
        } elseif ($this->ordersTableHasColumn('payment_status')) {
            $query->where('payment_status', 'paid');
        }

        return round((float) $query->sum('total'), 2);
    }

    private function calculateRestaurantRevenue(int $restaurantId): float
    {
        if (!$this->ordersTableExists() || !$this->ordersTableHasColumn('total')) {
            return 0.0;
        }

        $query = Order::query()->where('restaurant_id', $restaurantId);

        if ($this->ordersTableHasColumn('status') && $this->ordersTableHasColumn('payment_status')) {
            $query->where(function ($query) {
                $query->whereIn('status', ['completed', 'delivered'])
                    ->orWhere('payment_status', 'paid');
            });
        } elseif ($this->ordersTableHasColumn('status')) {
            $query->whereIn('status', ['completed', 'delivered']);
        } elseif ($this->ordersTableHasColumn('payment_status')) {
            $query->where('payment_status', 'paid');
        }

        return round((float) $query->sum('total'), 2);
    }

    private function countOrdersByStatuses(array $statuses): int
    {
        if (!$this->ordersTableHasColumn('status')) {
            return 0;
        }

        return Order::query()->whereIn('status', $statuses)->count();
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

    private function restaurantsTableHasColumn(string $column): bool
    {
        return $this->restaurantsTableExists() && Schema::hasColumn('restaurants', $column);
    }

    private function ordersTableHasColumn(string $column): bool
    {
        return $this->ordersTableExists() && Schema::hasColumn('orders', $column);
    }
}
