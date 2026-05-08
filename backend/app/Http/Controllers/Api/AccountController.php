<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Support\ResolvesCurrency;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Authenticated customer account (role: customer).
 * Owners and admins use dashboard/admin routes — not this controller.
 */
class AccountController extends Controller
{
    use ResolvesCurrency;

    public function profile(Request $request): JsonResponse
    {
        $user = $this->requireCustomer($request);
        if ($user instanceof JsonResponse) {
            return $user;
        }

        return response()->json([
            'success' => true,
            'user' => $this->serializeProfile($user),
        ]);
    }

    /**
     * PATCH customer profile — minimal additive fields (e.g. phone for checkout).
     */
    public function updateProfile(Request $request): JsonResponse
    {
        $user = $this->requireCustomer($request);
        if ($user instanceof JsonResponse) {
            return $user;
        }

        $validated = $request->validate([
            'phone' => ['nullable', 'string', 'max:50'],
        ]);

        $phone = isset($validated['phone'])
            ? trim((string) $validated['phone'])
            : null;
        $user->phone = $phone !== '' ? $phone : null;
        $user->save();

        return response()->json([
            'success' => true,
            'user' => $this->serializeProfile($user->fresh()),
        ]);
    }

    public function orders(Request $request): JsonResponse
    {
        $user = $this->requireCustomer($request);
        if ($user instanceof JsonResponse) {
            return $user;
        }

        $orders = Order::query()
            ->where('user_id', $user->id)
            ->orderByDesc('created_at')
            ->limit(100)
            ->get([
                'id',
                'restaurant_id',
                'order_number',
                'status',
                'total',
                'created_at',
            ]);

        $transformedOrders = $orders->map(function (Order $order) {
            $currency = $this->resolveOrderCurrencyCode($order);

            return [
                'id' => $order->id,
                'order_number' => $order->order_number,
                'status' => $order->status,
                'total' => (float) $order->total,
                'currency' => $currency,
                'created_at' => $order->created_at?->toIso8601String(),
            ];
        })->values();

        return response()->json([
            'success' => true,
            // Keep empty-history responses currency-neutral instead of implying USD/system.
            'currency' => $transformedOrders->first()['currency'] ?? null,
            'orders' => $transformedOrders,
        ]);
    }

    public function orderShow(Request $request, int $id): JsonResponse
    {
        $user = $this->requireCustomer($request);
        if ($user instanceof JsonResponse) {
            return $user;
        }

        $order = Order::query()
            ->with(['restaurant:id,name,slug'])
            ->where('user_id', $user->id)
            ->where('id', $id)
            ->first();

        if (!$order) {
            return response()->json([
                'success' => false,
                'message' => 'Order not found.',
            ], Response::HTTP_NOT_FOUND);
        }

        return response()->json([
            'success' => true,
            'currency' => $this->resolveOrderCurrencyCode($order),
            'order' => [
                'id' => $order->id,
                'order_number' => $order->order_number,
                'status' => $order->status,
                'payment_status' => $order->payment_status,
                'delivery_type' => $order->delivery_type,
                'subtotal' => (float) $order->subtotal,
                'delivery_fee' => (float) $order->delivery_fee,
                'total' => (float) $order->total,
                'currency' => $this->resolveOrderCurrencyCode($order),
                'created_at' => $order->created_at?->toIso8601String(),
                'restaurant_name' => $order->restaurant?->name,
                'restaurant_slug' => $order->restaurant?->slug,
                'user_id' => $order->user_id,
                'delivery_address_id' => $order->delivery_address_id,
                'assigned_driver_name' => $order->delivery_type === 'delivery' ? $order->assigned_driver_name : null,
                'assigned_driver_phone' => $order->delivery_type === 'delivery' ? $order->assigned_driver_phone : null,
            ],
        ]);
    }

    /**
     * Same data as GET /addresses, scoped under /account for API clarity.
     */
    public function addresses(Request $request): JsonResponse
    {
        $user = $this->requireCustomer($request);
        if ($user instanceof JsonResponse) {
            return $user;
        }

        $addresses = $user->addresses()
            ->orderByDesc('id')
            ->get();

        return response()->json([
            'success' => true,
            'addresses' => $addresses,
        ]);
    }

    /**
     * @return \App\Models\User|JsonResponse
     */
    private function requireCustomer(Request $request)
    {
        $user = $request->user();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated.',
            ], Response::HTTP_UNAUTHORIZED);
        }

        if (strtolower((string) $user->role) !== 'customer') {
            return response()->json([
                'success' => false,
                'message' => 'Customer account required.',
            ], Response::HTTP_FORBIDDEN);
        }

        return $user;
    }

    private function serializeProfile($user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone ?? null,
            'email_verified_at' => $user->email_verified_at?->toIso8601String(),
            'created_at' => $user->created_at?->toIso8601String(),
        ];
    }
}
