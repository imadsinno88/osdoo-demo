<?php

namespace App\Http\Controllers\Api;

use App\Events\OrderUpdated;
use App\Events\PublicOrderTrackingUpdated;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Services\DriverAssignmentService;
use App\Services\OrderDriverEarningSnapshot;
use App\Support\ResolvesCurrency;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class DriverOrderController extends Controller
{
    use ResolvesCurrency;

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $driverId = (int) $user->id;

        app(DriverAssignmentService::class)->processDueAssignmentTimeoutsForRestaurant(
            $user->restaurant_id ? (int) $user->restaurant_id : null
        );

        $orders = Order::query()
            ->with(['items.options'])
            ->where('delivery_type', 'delivery')
            ->where('assigned_driver_user_id', $driverId)
            ->whereNotIn('status', ['cancelled', 'delivered', 'completed'])
            ->orderByDesc('id')
            ->limit(100)
            ->get()
            ->map(fn (Order $o) => $this->transformOrder($o))
            ->values();

        return response()->json([
            'success' => true,
            'orders' => $orders,
        ]);
    }

    /**
     * Active + completed + earnings summary (driver home).
     */
    public function overview(Request $request): JsonResponse
    {
        $user = $request->user();
        $driverId = (int) $user->id;

        app(DriverAssignmentService::class)->processDueAssignmentTimeoutsForRestaurant(
            $user->restaurant_id ? (int) $user->restaurant_id : null
        );

        $activeOrders = Order::query()
            ->with(['items.options'])
            ->where('delivery_type', 'delivery')
            ->where('assigned_driver_user_id', $driverId)
            ->whereNotIn('status', ['cancelled', 'delivered', 'completed'])
            ->orderByDesc('id')
            ->limit(100)
            ->get()
            ->map(fn (Order $o) => $this->transformOrder($o))
            ->values();

        $completedOrders = Order::query()
            ->with(['items.options'])
            ->where('delivery_type', 'delivery')
            ->where('assigned_driver_user_id', $driverId)
            ->whereIn('status', ['delivered', 'completed'])
            ->orderByDesc('id')
            ->limit(100)
            ->get()
            ->map(fn (Order $o) => $this->transformOrder($o))
            ->values();

        return response()->json([
            'success' => true,
            'active_orders' => $activeOrders,
            'completed_orders' => $completedOrders,
            'earnings' => $this->earningsSummary(
                $driverId,
                $user->restaurant_id ? (int) $user->restaurant_id : null
            ),
        ]);
    }

    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'status' => 'required|in:out_for_delivery,delivered',
        ]);

        $user = $request->user();
        app(DriverAssignmentService::class)->processDueAssignmentTimeoutsForRestaurant(
            $user->restaurant_id ? (int) $user->restaurant_id : null
        );

        $order = Order::query()
            ->where('id', $id)
            ->where('assigned_driver_user_id', $user->id)
            ->where('delivery_type', 'delivery')
            ->first();

        if (! $order) {
            return response()->json([
                'success' => false,
                'message' => 'Order not found or not assigned to you.',
            ], 404);
        }

        if (
            Schema::hasColumn('orders', 'driver_assignment_status')
            && $order->assigned_driver_user_id
            && strtolower((string) $order->driver_assignment_status) === 'pending'
        ) {
            return response()->json([
                'success' => false,
                'message' => 'Accept this delivery before changing status.',
            ], 422);
        }

        $transitionError = $this->validateDriverStatusTransition(
            $order,
            (string) $validated['status']
        );
        if ($transitionError !== null) {
            return response()->json([
                'success' => false,
                'message' => $transitionError,
            ], 422);
        }

        $order->status = $validated['status'];
        $order->markDeliveredTimestampIfNeeded();
        $order->save();

        app(OrderDriverEarningSnapshot::class)->ensure($order->fresh());

        $order->refresh()->load(['items.options']);

        event(new OrderUpdated($order));
        event(new PublicOrderTrackingUpdated($order));

        return response()->json([
            'success' => true,
            'message' => 'Status updated.',
            'order' => $this->transformOrder($order),
        ]);
    }

    public function acceptAssignment(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        app(DriverAssignmentService::class)->processDueAssignmentTimeoutsForRestaurant(
            $user->restaurant_id ? (int) $user->restaurant_id : null
        );

        $order = Order::query()
            ->where('id', $id)
            ->where('assigned_driver_user_id', $user->id)
            ->where('delivery_type', 'delivery')
            ->first();

        if (! $order) {
            return response()->json([
                'success' => false,
                'message' => 'Order not found or not assigned to you.',
            ], 404);
        }

        if (Schema::hasColumn('orders', 'driver_assignment_status')) {
            if ((int) $order->assigned_driver_user_id !== (int) $user->id) {
                return response()->json([
                    'success' => false,
                    'message' => 'This order is not assigned to you.',
                ], 422);
            }
            if (strtolower((string) $order->driver_assignment_status) !== 'pending') {
                return response()->json([
                    'success' => false,
                    'message' => 'This order is not waiting for your response.',
                ], 422);
            }
        }

        $ok = app(DriverAssignmentService::class)->acceptPendingAssignment($order, (int) $user->id);
        if (! $ok) {
            return response()->json([
                'success' => false,
                'message' => 'This order is not waiting for your response.',
            ], 422);
        }

        $order->refresh()->load(['items.options']);

        event(new OrderUpdated($order));
        event(new PublicOrderTrackingUpdated($order));

        return response()->json([
            'success' => true,
            'message' => 'Delivery accepted.',
            'order' => $this->transformOrder($order),
        ]);
    }

    public function rejectAssignment(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        app(DriverAssignmentService::class)->processDueAssignmentTimeoutsForRestaurant(
            $user->restaurant_id ? (int) $user->restaurant_id : null
        );

        $order = Order::query()
            ->where('id', $id)
            ->where('assigned_driver_user_id', $user->id)
            ->where('delivery_type', 'delivery')
            ->first();

        if (! $order) {
            return response()->json([
                'success' => false,
                'message' => 'Order not found or not assigned to you.',
            ], 404);
        }

        $ok = app(DriverAssignmentService::class)->applyRejectOrSkip($order, (int) $user->id, 'rejected');
        if (! $ok) {
            return response()->json([
                'success' => false,
                'message' => 'This order is not waiting for your response.',
            ], 422);
        }

        $order = Order::query()->where('id', $id)->with(['items.options'])->first();

        return response()->json([
            'success' => true,
            'message' => 'Assignment declined.',
            'order' => $order ? $this->transformOrder($order) : null,
        ]);
    }

    public function skipAssignment(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        app(DriverAssignmentService::class)->processDueAssignmentTimeoutsForRestaurant(
            $user->restaurant_id ? (int) $user->restaurant_id : null
        );

        $order = Order::query()
            ->where('id', $id)
            ->where('assigned_driver_user_id', $user->id)
            ->where('delivery_type', 'delivery')
            ->first();

        if (! $order) {
            return response()->json([
                'success' => false,
                'message' => 'Order not found or not assigned to you.',
            ], 404);
        }

        $ok = app(DriverAssignmentService::class)->applyRejectOrSkip($order, (int) $user->id, 'skipped');
        if (! $ok) {
            return response()->json([
                'success' => false,
                'message' => 'This order is not waiting for your response.',
            ], 422);
        }

        $order = Order::query()->where('id', $id)->with(['items.options'])->first();

        return response()->json([
            'success' => true,
            'message' => 'Assignment skipped for now.',
            'order' => $order ? $this->transformOrder($order) : null,
        ]);
    }

    /**
     * Optional coarse location for smart dispatch (no live tracking).
     */
    public function updateLocation(Request $request): JsonResponse
    {
        $user = $request->user();
        if (
            ! Schema::hasColumn('users', 'current_lat')
            || ! Schema::hasColumn('users', 'current_lng')
        ) {
            return response()->json([
                'success' => false,
                'message' => 'Location storage is not available yet.',
            ], 501);
        }

        $validated = $request->validate([
            'current_lat' => ['required', 'numeric', 'between:-90,90'],
            'current_lng' => ['required', 'numeric', 'between:-180,180'],
        ]);

        $user->current_lat = (float) $validated['current_lat'];
        $user->current_lng = (float) $validated['current_lng'];
        $user->save();

        return response()->json([
            'success' => true,
            'message' => 'Location updated.',
            'current_lat' => $user->current_lat,
            'current_lng' => $user->current_lng,
        ]);
    }

    private function transformOrder(Order $order): array
    {
        $latestPaymentTransaction = PaymentTransaction::query()
            ->where('order_id', $order->id)
            ->latest()
            ->first();
        $currency = $this->resolveOrderCurrencyCode($order, $latestPaymentTransaction);

        return [
            'id' => $order->id,
            'order_number' => $order->order_number,
            'customer_name' => $order->customer_name,
            'customer_phone' => $order->customer_phone,
            'customer_address' => $order->customer_address,
            'delivery_type' => $order->delivery_type,
            'status' => $order->status,
            'payment_method' => $order->payment_method,
            'payment_status' => $order->payment_status,
            'currency' => $currency,
            'subtotal' => (float) ($order->subtotal ?? 0),
            'delivery_fee' => (float) ($order->delivery_fee ?? 0),
            'total' => (float) ($order->total ?? 0),
            'notes' => $order->notes,
            'created_at' => $order->created_at,
            'driver_earning_amount' => Schema::hasColumn('orders', 'driver_earning_amount')
                ? ($order->driver_earning_amount !== null ? (float) $order->driver_earning_amount : null)
                : null,
            'driver_earning_mode_used' => Schema::hasColumn('orders', 'driver_earning_mode_used')
                ? $order->driver_earning_mode_used
                : null,
            'driver_assignment_status' => Schema::hasColumn('orders', 'driver_assignment_status')
                ? $order->driver_assignment_status
                : null,
            'driver_assignment_expires_at' => Schema::hasColumn('orders', 'driver_assignment_expires_at')
                ? $order->driver_assignment_expires_at
                : null,
            'items' => $order->items->map(function ($item) {
                return [
                    'id' => $item->id,
                    'item_name' => $item->item_name,
                    'quantity' => (int) ($item->quantity ?? 1),
                    'price' => (float) ($item->price ?? 0),
                    'subtotal' => (float) ($item->total_price ?? (($item->price ?? 0) * ($item->quantity ?? 1))),
                ];
            })->values(),
            'payment_transaction' => $latestPaymentTransaction ? [
                'status' => $latestPaymentTransaction->status,
                'currency' => $this->resolveTransactionCurrencyCode(
                    $latestPaymentTransaction,
                    $order->restaurant_id ? (int) $order->restaurant_id : null
                ),
            ] : null,
        ];
    }

    private function earningsSummary(int $driverId, ?int $restaurantId = null): array
    {
        $currency = $this->resolveRestaurantCurrencyCode($restaurantId);

        if (! Schema::hasColumn('orders', 'driver_earning_amount')) {
            return [
                'currency' => $currency,
                'total_deliveries' => 0,
                'total_earnings' => 0.0,
                'this_month_earnings' => 0.0,
                'last_month_earnings' => 0.0,
            ];
        }

        $base = Order::query()
            ->where('assigned_driver_user_id', $driverId)
            ->where('delivery_type', 'delivery')
            ->whereIn('status', ['delivered', 'completed']);

        $totalDeliveries = (clone $base)->count();
        $totalEarnings = (float) (clone $base)->sum('driver_earning_amount');

        $thisStart = now()->startOfMonth();
        $thisEnd = now()->endOfMonth();
        $lastStart = now()->subMonthNoOverflow()->startOfMonth();
        $lastEnd = now()->subMonthNoOverflow()->endOfMonth();

        $thisMonthEarnings = (float) (clone $base)
            ->where(function ($q) use ($thisStart, $thisEnd) {
                if (Schema::hasColumn('orders', 'delivered_at')) {
                    $q->where(function ($q2) use ($thisStart, $thisEnd) {
                        $q2->whereNotNull('delivered_at')
                            ->where('delivered_at', '>=', $thisStart)
                            ->where('delivered_at', '<=', $thisEnd);
                    })->orWhere(function ($q2) use ($thisStart, $thisEnd) {
                        $q2->whereNull('delivered_at')
                            ->where('updated_at', '>=', $thisStart)
                            ->where('updated_at', '<=', $thisEnd);
                    });
                } else {
                    $q->where('updated_at', '>=', $thisStart)
                        ->where('updated_at', '<=', $thisEnd);
                }
            })
            ->sum('driver_earning_amount');

        $lastMonthEarnings = (float) (clone $base)
            ->where(function ($q) use ($lastStart, $lastEnd) {
                if (Schema::hasColumn('orders', 'delivered_at')) {
                    $q->where(function ($q2) use ($lastStart, $lastEnd) {
                        $q2->whereNotNull('delivered_at')
                            ->where('delivered_at', '>=', $lastStart)
                            ->where('delivered_at', '<=', $lastEnd);
                    })->orWhere(function ($q2) use ($lastStart, $lastEnd) {
                        $q2->whereNull('delivered_at')
                            ->where('updated_at', '>=', $lastStart)
                            ->where('updated_at', '<=', $lastEnd);
                    });
                } else {
                    $q->where('updated_at', '>=', $lastStart)
                        ->where('updated_at', '<=', $lastEnd);
                }
            })
            ->sum('driver_earning_amount');

        return [
            'currency' => $currency,
            'total_deliveries' => $totalDeliveries,
            'total_earnings' => round($totalEarnings, 2),
            'this_month_earnings' => round($thisMonthEarnings, 2),
            'last_month_earnings' => round($lastMonthEarnings, 2),
        ];
    }

    private function validateDriverStatusTransition(Order $order, string $targetStatus): ?string
    {
        $current = strtolower((string) $order->status);
        $target = strtolower(trim($targetStatus));

        if ($target === 'out_for_delivery') {
            if ($current === 'out_for_delivery') {
                return 'This order is already out for delivery.';
            }

            if ($current !== 'ready_for_delivery') {
                return 'This order must be marked ready for delivery before you can take it out.';
            }

            return null;
        }

        if ($target === 'delivered') {
            if (in_array($current, ['delivered', 'completed'], true)) {
                return 'This order is already completed.';
            }

            if ($current !== 'out_for_delivery') {
                return 'Mark this order out for delivery before marking it delivered.';
            }
        }

        return null;
    }

}
