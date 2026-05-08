<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Order;
use App\Models\Restaurant;
use App\Support\ResolvesCurrency;
use App\Services\PlanEnforcement;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Response;
use Illuminate\Support\Facades\Schema;

class CustomerController extends Controller
{
    use ResolvesCurrency;

    public function store(Request $request)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context not found for this user.',
            ], 422);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:255'],
            'address' => ['nullable', 'string'],
            'notes' => ['nullable', 'string'],
            'email' => ['nullable', 'email', 'max:255'],
        ]);

        $name = $this->nullableTrim($validated['name'] ?? null);
        $phone = $this->nullableTrim($validated['phone'] ?? null);
        if ($name === null || $phone === null) {
            return response()->json([
                'success' => false,
                'message' => 'Name and phone are required.',
            ], 422);
        }

        $customer = Customer::create([
            'restaurant_id' => $restaurantId,
            'name' => $name,
            'phone' => $phone,
            'address' => $this->nullableTrim($validated['address'] ?? null),
            'notes' => $this->nullableTrim($validated['notes'] ?? null),
            'email' => $this->nullableTrim($validated['email'] ?? null),
            'is_guest' => false,
            'total_orders' => 0,
            'total_spent' => 0,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Customer created successfully.',
            'customer' => $this->transformCustomer($customer, true),
        ], 201);
    }

    public function index(Request $request)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context not found for this user.',
            ], 422);
        }

        return $this->buildCustomerIndexResponse($request, $restaurantId);
    }

    public function campaignIndex(Request $request)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context not found for this user.',
            ], 422);
        }

        $restaurant = Restaurant::query()
            ->with('activeSubscription.plan')
            ->find($restaurantId);

        if (! $restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found for this user.',
            ], 404);
        }

        $denied = PlanEnforcement::ensureHasFeature(
            $restaurant,
            'campaigns',
            'Upgrade your plan to use customer campaigns or ask your platform admin to enable campaigns on your plan.'
        );
        if ($denied) {
            return $denied;
        }

        return $this->buildCustomerIndexResponse($request, $restaurantId);
    }

    private function buildCustomerIndexResponse(Request $request, int $restaurantId)
    {
        $currency = $this->resolveRestaurantCurrencyCode($restaurantId);
        $search = trim((string) $request->get('search', ''));
        $segment = trim((string) $request->get('segment', 'all'));
        $sort = trim((string) $request->get('sort', 'latest'));

        $query = Customer::query()->where('restaurant_id', $restaurantId);

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if ($segment !== '' && $segment !== 'all') {
            if ($segment === 'vip') {
                $query->where('total_spent', '>=', 100);
            } elseif ($segment === 'frequent') {
                $query->where('total_orders', '>=', 3);
            } elseif ($segment === 'new') {
                $query->where('total_orders', '<=', 1);
            } elseif ($segment === 'inactive') {
                $query->where(function ($q) {
                    $q->whereNull('last_order_at')
                        ->orWhere('last_order_at', '<', now()->subDays(30));
                });
            }
        }

        if ($sort === 'spent_desc') {
            $query->orderByDesc('total_spent');
        } elseif ($sort === 'orders_desc') {
            $query->orderByDesc('total_orders');
        } elseif ($sort === 'name_asc') {
            $query->orderBy('name');
        } else {
            $query->orderByDesc('last_order_at')
                ->orderByDesc('created_at');
        }

        $customers = $query->get();

        $allCustomers = Customer::query()
            ->where('restaurant_id', $restaurantId)
            ->get();

        $summary = [
            'currency' => $currency,
            'total_customers' => $allCustomers->count(),
            'vip_customers' => $allCustomers->where('total_spent', '>=', 100)->count(),
            'frequent_customers' => $allCustomers->where('total_orders', '>=', 3)->count(),
            'new_customers' => $allCustomers->where('total_orders', '<=', 1)->count(),
            'inactive_customers' => $allCustomers->filter(function ($customer) {
                return !$customer->last_order_at || $customer->last_order_at->lt(now()->subDays(30));
            })->count(),
            'total_revenue_from_customers' => round((float) $allCustomers->sum('total_spent'), 2),

            // backward-compatible aliases
            'repeat_customers' => $allCustomers->where('total_orders', '>=', 2)->count(),
            'customers_with_phone' => $allCustomers->filter(function ($customer) {
                return !empty(trim((string) ($customer->phone ?? '')));
            })->count(),
        ];

        return response()->json([
            'success' => true,
            'currency' => $currency,
            'customers' => $customers->map(fn ($customer) => $this->transformCustomer($customer))->values(),
            'summary' => $summary,
            'filters' => [
                'search' => $search,
                'segment' => $segment,
                'sort' => $sort,
            ],
        ]);
    }

    public function show(Request $request, $id)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context not found for this user.',
            ], 422);
        }

        $customer = Customer::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->firstOrFail();

        $recentOrders = Order::query()
            ->where('customer_id', $customer->id)
            ->latest()
            ->take(10)
            ->get()
            ->map(function ($order) {
                return [
                    'id' => $order->id,
                    'order_number' => $order->order_number,
                    'status' => $order->status,
                    'payment_status' => $order->payment_status,
                    'delivery_type' => $order->delivery_type,
                    'payment_method' => $order->payment_method,
                    'total' => (float) ($order->total ?? 0),
                    'currency' => $this->resolveRestaurantCurrencyCode(
                        $order->restaurant_id ? (int) $order->restaurant_id : null
                    ),
                    'created_at' => $order->created_at,
                ];
            })->values();

        return response()->json([
            'success' => true,
            'currency' => $this->resolveRestaurantCurrencyCode($restaurantId),
            'customer' => $this->transformCustomer($customer, true),
            'recent_orders' => $recentOrders,
            'orders' => $recentOrders, // backward compatibility for frontend
        ]);
    }

    public function update(Request $request, $id)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context not found for this user.',
            ], 422);
        }

        $customer = Customer::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->firstOrFail();

        $validated = $request->validate([
            'name' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string'],
            'notes' => ['nullable', 'string'],
            'tags' => ['nullable', 'array'],
            'tags.*' => ['string', 'max:100'],
            'accepts_marketing' => ['nullable', 'boolean'],
            'whatsapp_opt_in' => ['nullable', 'boolean'],
        ]);

        $customer->update([
            'name' => $this->nullableTrim($validated['name'] ?? $customer->name),
            'phone' => $this->nullableTrim($validated['phone'] ?? $customer->phone),
            'email' => $this->nullableTrim($validated['email'] ?? $customer->email),
            'address' => $this->nullableTrim($validated['address'] ?? $customer->address),
            'notes' => $this->nullableTrim($validated['notes'] ?? $customer->notes),
            'tags' => array_key_exists('tags', $validated) ? $validated['tags'] : $customer->tags,
            'accepts_marketing' => array_key_exists('accepts_marketing', $validated)
                ? (bool) $validated['accepts_marketing']
                : $customer->accepts_marketing,
            'whatsapp_opt_in' => array_key_exists('whatsapp_opt_in', $validated)
                ? (bool) $validated['whatsapp_opt_in']
                : $customer->whatsapp_opt_in,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Customer updated successfully.',
            'customer' => $this->transformCustomer($customer->fresh(), true),
        ]);
    }

    public function export(Request $request)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context not found for this user.',
            ], 422);
        }

        $restaurant = Restaurant::query()
            ->with('activeSubscription.plan')
            ->find($restaurantId);

        if (! $restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found for this user.',
            ], 404);
        }

        $denied = PlanEnforcement::ensureHasFeature(
            $restaurant,
            'customers_export',
            'Upgrade your plan to export customers (CSV) or ask your platform admin to enable customer export on your plan.'
        );
        if ($denied) {
            return $denied;
        }

        $customers = Customer::query()
            ->where('restaurant_id', $restaurantId)
            ->latest()
            ->get();

        $filename = 'customers-' . now()->format('Y-m-d-H-i-s') . '.csv';

        $headers = [
            'Content-Type' => 'text/csv',
            'Content-Disposition' => 'attachment; filename="' . $filename . '"',
        ];

        $callback = function () use ($customers) {
            $handle = fopen('php://output', 'w');

            fputcsv($handle, [
                'id',
                'name',
                'phone',
                'email',
                'address',
                'total_orders',
                'total_spent',
                'last_order_at',
                'segment',
                'is_guest',
                'accepts_marketing',
                'whatsapp_opt_in',
                'created_at',
            ]);

            foreach ($customers as $customer) {
                fputcsv($handle, [
                    $customer->id,
                    $customer->name,
                    $customer->phone,
                    $customer->email,
                    $customer->address,
                    (int) ($customer->total_orders ?? 0),
                    (float) ($customer->total_spent ?? 0),
                    $customer->last_order_at,
                    $this->resolveSegment($customer),
                    (int) ($customer->is_guest ?? true),
                    (int) ($customer->accepts_marketing ?? false),
                    (int) ($customer->whatsapp_opt_in ?? false),
                    $customer->created_at,
                ]);
            }

            fclose($handle);
        };

        return Response::stream($callback, 200, $headers);
    }

    public function campaignExport(Request $request)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context not found for this user.',
            ], 422);
        }

        $restaurant = Restaurant::query()
            ->with('activeSubscription.plan')
            ->find($restaurantId);

        if (! $restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found for this user.',
            ], 404);
        }

        $denied = PlanEnforcement::ensureHasFeature(
            $restaurant,
            'campaigns',
            'Upgrade your plan to use customer campaigns or ask your platform admin to enable campaigns on your plan.'
        );
        if ($denied) {
            return $denied;
        }

        return $this->export($request);
    }

    private function transformCustomer(Customer $customer, bool $full = false): array
    {
        $data = [
            'id' => $customer->id,
            'name' => $customer->name,
            'phone' => $customer->phone,
            'email' => $customer->email,
            'address' => $customer->address,
            'total_orders' => (int) ($customer->total_orders ?? 0),
            'total_spent' => (float) ($customer->total_spent ?? 0),
            'last_order_at' => $customer->last_order_at,
            'is_guest' => (bool) ($customer->is_guest ?? true),
            'segment' => $this->resolveSegment($customer),
            'currency' => $this->resolveRestaurantCurrencyCode((int) $customer->restaurant_id),
            'created_at' => $customer->created_at,
        ];

        if ($full) {
            $data['notes'] = $customer->notes;
            $data['tags'] = is_array($customer->tags) ? $customer->tags : [];
            $data['accepts_marketing'] = (bool) ($customer->accepts_marketing ?? false);
            $data['whatsapp_opt_in'] = (bool) ($customer->whatsapp_opt_in ?? false);
            $data['updated_at'] = $customer->updated_at;
        }

        return $data;
    }

    private function resolveSegment(Customer $customer): string
    {
        $totalOrders = (int) ($customer->total_orders ?? 0);
        $totalSpent = (float) ($customer->total_spent ?? 0);
        $lastOrderAt = $customer->last_order_at;

        if ($totalSpent >= 100) {
            return 'vip';
        }

        if ($totalOrders >= 3) {
            return 'frequent';
        }

        if (!$lastOrderAt || $lastOrderAt->lt(now()->subDays(30))) {
            return 'inactive';
        }

        if ($totalOrders <= 1) {
            return 'new';
        }

        return 'standard';
    }

    private function resolveRestaurantId($user): ?int
    {
        if (!$user) {
            return null;
        }

        if (!empty($user->restaurant_id)) {
            return (int) $user->restaurant_id;
        }

        if (Schema::hasColumn('restaurants', 'owner_id')) {
            $restaurantId = Restaurant::query()
                ->where('owner_id', $user->id)
                ->value('id');

            if ($restaurantId) {
                return (int) $restaurantId;
            }
        }

        if (Schema::hasColumn('restaurants', 'user_id')) {
            $restaurantId = Restaurant::query()
                ->where('user_id', $user->id)
                ->value('id');

            if ($restaurantId) {
                return (int) $restaurantId;
            }
        }

        return null;
    }

    private function nullableTrim($value): ?string
    {
        if ($value === null) {
            return null;
        }

        $value = trim((string) $value);

        return $value === '' ? null : $value;
    }
}
