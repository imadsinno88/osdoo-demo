<?php

namespace App\Http\Controllers\Api;

use App\Events\OrderUpdated;
use App\Events\PublicOrderTrackingUpdated;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Restaurant;
use App\Models\User;
use App\Services\DriverAssignmentService;
use App\Support\ResolvesCurrency;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password as PasswordRule;

class RestaurantDriverController extends Controller
{
    use ResolvesCurrency;

    public function index(Request $request): JsonResponse
    {
        $restaurantId = $this->resolveOwnerRestaurantId($request);
        if (! $restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'No restaurant context found for this user.',
            ], 422);
        }

        $q = User::query()
            ->where('restaurant_id', $restaurantId)
            ->whereRaw('lower(role) = ?', ['driver'])
            ->orderBy('name');

        $rows = $q->get();
        $ids = $rows->pluck('id')->all();
        $statsById = collect();
        if (count($ids) > 0
            && Schema::hasTable('orders')
            && Schema::hasColumn('orders', 'driver_earning_amount')
            && Schema::hasColumn('orders', 'assigned_driver_user_id')
        ) {
            $statsById = Order::query()
                ->where('restaurant_id', $restaurantId)
                ->where('delivery_type', 'delivery')
                ->whereIn('assigned_driver_user_id', $ids)
                ->whereIn('status', ['delivered', 'completed'])
                ->selectRaw('assigned_driver_user_id, COUNT(*) as deliveries_count, COALESCE(SUM(driver_earning_amount), 0) as earnings_total')
                ->groupBy('assigned_driver_user_id')
                ->get()
                ->keyBy('assigned_driver_user_id');
        }

        $drivers = $rows->map(function (User $u) use ($statsById) {
            $row = $statsById->get($u->id);

            return $this->transformDriver($u, $row);
        })->values();

        return response()->json([
            'success' => true,
            'currency' => $this->resolveRestaurantCurrencyCode($restaurantId),
            'drivers' => $drivers,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $restaurantId = $this->resolveOwnerRestaurantId($request);
        if (! $restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'No restaurant context found for this user.',
            ], 422);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:50'],
            'password' => [
                'required',
                'string',
                'confirmed',
                PasswordRule::min(8)->letters()->mixedCase()->numbers(),
            ],
        ]);

        $user = User::create([
            'restaurant_id' => $restaurantId,
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'] ?? null,
            'password' => Hash::make($validated['password']),
            'role' => 'driver',
            'is_active' => true,
            'is_available' => true,
        ]);

        return response()->json([
            'success' => true,
            'currency' => $this->resolveRestaurantCurrencyCode($restaurantId),
            'driver' => $this->transformDriver($user->fresh(), null),
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $restaurantId = $this->resolveOwnerRestaurantId($request);
        if (! $restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'No restaurant context found for this user.',
            ], 422);
        }

        $driver = User::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->whereRaw('lower(role) = ?', ['driver'])
            ->first();

        if (! $driver) {
            return response()->json([
                'success' => false,
                'message' => 'Driver not found.',
            ], 404);
        }

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'email' => ['sometimes', 'email', 'max:255', Rule::unique('users', 'email')->ignore($driver->id)],
            'phone' => ['nullable', 'string', 'max:50'],
            'password' => [
                'nullable',
                'string',
                'confirmed',
                PasswordRule::min(8)->letters()->mixedCase()->numbers(),
            ],
            'is_active' => ['sometimes', 'boolean'],
            'is_available' => ['sometimes', 'boolean'],
        ]);

        if (array_key_exists('name', $validated)) {
            $driver->name = $validated['name'];
        }
        if (array_key_exists('email', $validated)) {
            $driver->email = $validated['email'];
        }
        if (array_key_exists('phone', $validated)) {
            $driver->phone = $validated['phone'];
        }
        if (! empty($validated['password'] ?? null)) {
            $driver->password = Hash::make($validated['password']);
        }
        if (array_key_exists('is_active', $validated) && Schema::hasColumn('users', 'is_active')) {
            $driver->is_active = (bool) $validated['is_active'];
        }
        if (array_key_exists('is_available', $validated) && Schema::hasColumn('users', 'is_available')) {
            $driver->is_available = (bool) $validated['is_available'];
        }

        $driver->save();

        return response()->json([
            'success' => true,
            'currency' => $this->resolveRestaurantCurrencyCode($restaurantId),
            'driver' => $this->transformDriver($driver->fresh(), null),
        ]);
    }

    /**
     * Remove a driver user. Does not delete orders: clears assigned_driver_user_id
     * only (snapshots name/phone on orders are unchanged). Safe without cascade.
     */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $restaurantId = $this->resolveOwnerRestaurantId($request);
        if (! $restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'No restaurant context found for this user.',
            ], 422);
        }

        $driver = User::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->whereRaw('lower(role) = ?', ['driver'])
            ->first();

        if (! $driver) {
            return response()->json([
                'success' => false,
                'message' => 'Driver not found.',
            ], 404);
        }

        $affectedOrderIds = [];

        DB::transaction(function () use ($driver, &$affectedOrderIds) {
            if (Schema::hasTable('orders') && Schema::hasColumn('orders', 'assigned_driver_user_id')) {
                $affectedOrderIds = Order::query()
                    ->where('assigned_driver_user_id', $driver->id)
                    ->pluck('id')
                    ->map(fn ($value) => (int) $value)
                    ->all();

                $row = [
                    'assigned_driver_user_id' => null,
                ];
                if (Schema::hasColumn('orders', 'driver_assignment_status')) {
                    $row['driver_assignment_status'] = null;
                }
                if (Schema::hasColumn('orders', 'driver_assignment_expires_at')) {
                    $row['driver_assignment_expires_at'] = null;
                }
                if (Schema::hasColumn('orders', 'reassign_excluded_driver_user_id')) {
                    $row['reassign_excluded_driver_user_id'] = null;
                }
                Order::query()
                    ->where('assigned_driver_user_id', $driver->id)
                    ->update($row);
            }
            $driver->delete();
        });

        $driverAssignmentService = app(DriverAssignmentService::class);
        foreach (array_values(array_unique($affectedOrderIds)) as $orderId) {
            $order = Order::query()->find($orderId);
            if (! $order) {
                continue;
            }

            $driverAssignmentService->tryAutoAssign($order);

            $freshOrder = $order->fresh();
            if (! $freshOrder) {
                continue;
            }

            event(new OrderUpdated($freshOrder));
            event(new PublicOrderTrackingUpdated($freshOrder));
        }

        return response()->json([
            'success' => true,
            'message' => 'Driver removed. Existing orders keep saved contact details.',
        ]);
    }

    private function transformDriver(User $u, $stats = null): array
    {
        $deliveries = 0;
        $earnings = 0.0;
        if ($stats && Schema::hasColumn('orders', 'driver_earning_amount')) {
            $deliveries = (int) ($stats->deliveries_count ?? 0);
            $earnings = (float) ($stats->earnings_total ?? 0);
        }

        return [
            'id' => $u->id,
            'name' => $u->name,
            'email' => $u->email,
            'phone' => $u->phone,
            'role' => $u->role,
            'restaurant_id' => $u->restaurant_id,
            'is_active' => Schema::hasColumn('users', 'is_active') ? (bool) $u->is_active : true,
            'is_available' => Schema::hasColumn('users', 'is_available') ? (bool) $u->is_available : true,
            'created_at' => $u->created_at,
            'deliveries_count' => $deliveries,
            'earnings_total' => round($earnings, 2),
            'currency' => $this->resolveRestaurantCurrencyCode(
                $u->restaurant_id ? (int) $u->restaurant_id : null
            ),
        ];
    }

    private function resolveOwnerRestaurantId(Request $request): ?int
    {
        $user = $request->user();
        if (! $user || strtolower((string) $user->role) === 'driver') {
            return null;
        }

        if (! empty($user->restaurant_id)) {
            return (int) $user->restaurant_id;
        }

        if (Schema::hasColumn('restaurants', 'owner_id')) {
            $id = Restaurant::query()->where('owner_id', $user->id)->value('id');
            if ($id) {
                return (int) $id;
            }
        }

        if (Schema::hasColumn('restaurants', 'user_id')) {
            $id = Restaurant::query()->where('user_id', $user->id)->value('id');
            if ($id) {
                return (int) $id;
            }
        }

        return null;
    }
}
