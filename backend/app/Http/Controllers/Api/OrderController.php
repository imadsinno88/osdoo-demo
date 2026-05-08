<?php

namespace App\Http\Controllers\Api;

use App\Events\OrderUpdated;
use App\Events\PublicOrderTrackingUpdated;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Models\Restaurant;
use App\Models\Setting;
use App\Models\User;
use App\Services\DriverAssignmentService;
use App\Services\OrderDriverEarningSnapshot;
use App\Support\PublicMediaStorage;
use App\Support\ResolvesCurrency;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class OrderController extends Controller
{
    use ResolvesCurrency;

    public function index(Request $request)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'No restaurant context found for this user.',
            ], 422);
        }

        app(DriverAssignmentService::class)->processDueAssignmentTimeoutsForRestaurant($restaurantId);

        $search = trim((string) $request->query('search', ''));
        $status = trim((string) $request->query('status', ''));
        $type = trim((string) $request->query('type', ''));
        $source = trim((string) $request->query('source', ''));
        $paymentStatus = trim((string) $request->query('payment_status', ''));

        $query = Order::query()
            ->with([
                'items.options',
            ])
            ->where('restaurant_id', $restaurantId)
            ->latest();

        if ($search !== '') {
            $query->where(function ($subQuery) use ($search) {
                $subQuery
                    ->where('order_number', 'like', '%' . $search . '%')
                    ->orWhere('customer_name', 'like', '%' . $search . '%')
                    ->orWhere('customer_phone', 'like', '%' . $search . '%');
            });
        }

        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        if ($type !== '' && $type !== 'all') {
            $query->where('delivery_type', $type);
        }

        if ($source !== '' && $source !== 'all') {
            $query->where('source', $source);
        }

        if ($paymentStatus !== '' && $paymentStatus !== 'all') {
            $query->where('payment_status', $paymentStatus);
        }

        $orders = $query->get()->map(function ($order) {
            return $this->transformOrder($order);
        })->values();

        return response()->json([
            'success' => true,
            'orders' => $orders,
        ]);
    }

    public function show(Request $request, int $id)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'No restaurant context found for this user.',
            ], 422);
        }

        $order = Order::query()
            ->with([
                'items.options',
            ])
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->first();

        if (!$order) {
            return response()->json([
                'success' => false,
                'message' => 'Order not found.',
            ], 404);
        }

        app(DriverAssignmentService::class)->processDueAssignmentTimeoutsForRestaurant($restaurantId);

        return response()->json([
            'success' => true,
            'order' => $this->transformOrder($order),
        ]);
    }

    public function store(Request $request)
    {
        return response()->json([
            'success' => false,
            'message' => 'Owner-side manual order creation is not implemented in this step.',
        ], 422);
    }

    public function updateStatus(Request $request, int $id)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'No restaurant context found for this user.',
            ], 422);
        }

        $validated = $request->validate([
            'status' => 'required|in:pending,confirmed,preparing,ready,ready_for_delivery,out_for_delivery,delivered,completed,cancelled',
        ]);

        $order = Order::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->first();

        if (!$order) {
            return response()->json([
                'success' => false,
                'message' => 'Order not found.',
            ], 404);
        }

        if (! $this->isStatusAllowedForOrder($order, $validated['status'])) {
            return response()->json([
                'success' => false,
                'message' => $this->statusNotAllowedMessage($order, $validated['status']),
            ], 422);
        }

        $order->status = $validated['status'];
        $order->markDeliveredTimestampIfNeeded();
        $order->save();

        app(OrderDriverEarningSnapshot::class)->ensure($order->fresh());

        $order->refresh()->load([
            'items.options',
        ]);

        event(new OrderUpdated($order));
        event(new PublicOrderTrackingUpdated($order));

        return response()->json([
            'success' => true,
            'message' => 'Order status updated successfully.',
            'order' => $this->transformOrder($order),
        ]);
    }

    public function markPaid(Request $request, int $id)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'No restaurant context found for this user.',
            ], 422);
        }

        $order = Order::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->first();

        if (!$order) {
            return response()->json([
                'success' => false,
                'message' => 'Order not found.',
            ], 404);
        }

        $order->payment_status = 'paid';
        $order->save();

        $order->refresh()->load([
            'items.options',
        ]);

        event(new OrderUpdated($order));
        event(new PublicOrderTrackingUpdated($order));

        return response()->json([
            'success' => true,
            'message' => 'Cash payment marked as paid successfully.',
            'order' => $this->transformOrder($order),
        ]);
    }

    /**
     * Optional driver / courier contact for delivery orders only (display + handoff).
     */
    public function updateDeliveryAssignment(Request $request, int $id)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (! $restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'No restaurant context found for this user.',
            ], 422);
        }

        $validated = $request->validate([
            'assigned_driver_user_id' => 'nullable|integer|exists:users,id',
            'assigned_driver_name' => 'nullable|string|max:120',
            'assigned_driver_phone' => 'nullable|string|max:40',
        ]);

        $order = Order::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->first();

        if (! $order) {
            return response()->json([
                'success' => false,
                'message' => 'Order not found.',
            ], 404);
        }

        if ($order->delivery_type !== 'delivery') {
            return response()->json([
                'success' => false,
                'message' => 'Driver assignment applies to delivery orders only.',
            ], 422);
        }

        $settings = Setting::query()->where('restaurant_id', $restaurantId)->first();
        if (
            $settings
            && Schema::hasColumn('settings', 'auto_assign_delivery_orders')
            && (bool) $settings->auto_assign_delivery_orders
            && ! (bool) $settings->manual_assign_delivery_orders
            && array_key_exists('assigned_driver_user_id', $validated)
            && $validated['assigned_driver_user_id'] !== null
        ) {
            return response()->json([
                'success' => false,
                'message' => 'Automatic delivery assignment is enabled. Turn it off in settings to assign drivers manually.',
            ], 422);
        }

        $uid = $validated['assigned_driver_user_id'] ?? null;
        if ($uid !== null && $uid !== '') {
            $driver = User::query()
                ->where('id', (int) $uid)
                ->where('restaurant_id', $restaurantId)
                ->whereRaw('lower(role) = ?', ['driver'])
                ->first();

            if (! $driver) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid driver for this restaurant.',
                ], 422);
            }

            if (Schema::hasColumn('users', 'is_active') && ! (bool) $driver->is_active) {
                return response()->json([
                    'success' => false,
                    'message' => 'This driver account is disabled.',
                ], 422);
            }

            $order->assigned_driver_user_id = $driver->id;
            $order->assigned_driver_name = $this->nullableTrimString($driver->name) ?: 'Driver';
            $p = $this->nullableTrimString($driver->phone ?? null);
            $order->assigned_driver_phone = $p;
        } else {
            $order->assigned_driver_user_id = null;
            $order->assigned_driver_name = $this->nullableTrimString($validated['assigned_driver_name'] ?? null);
            $order->assigned_driver_phone = $this->nullableTrimString($validated['assigned_driver_phone'] ?? null);
        }

        $driverSvc = app(DriverAssignmentService::class);
        if ($order->assigned_driver_user_id) {
            $driverSvc->markPendingForAssignedDriver($order, $settings);
        } elseif ($order->assigned_driver_name || $order->assigned_driver_phone) {
            $driverSvc->markManualContactWithoutLinkedDriver($order);
        } else {
            $driverSvc->clearAssignmentStateOnUnassign($order);
        }

        $order->save();

        app(OrderDriverEarningSnapshot::class)->ensure($order->fresh());

        $order->refresh()->load([
            'items.options',
        ]);

        event(new OrderUpdated($order));
        event(new PublicOrderTrackingUpdated($order));

        return response()->json([
            'success' => true,
            'message' => 'Delivery assignment updated.',
            'order' => $this->transformOrder($order),
        ]);
    }

    private function nullableTrimString(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }
        $s = trim((string) $value);

        return $s === '' ? null : $s;
    }

    /**
     * @return string[]
     */
    private function deliveryOnlyStatuses(): array
    {
        return ['ready_for_delivery', 'out_for_delivery', 'delivered'];
    }

    private function isStatusAllowedForOrder(Order $order, string $status): bool
    {
        if (in_array($status, $this->deliveryOnlyStatuses(), true)) {
            return $order->delivery_type === 'delivery';
        }

        return true;
    }

    private function statusNotAllowedMessage(Order $order, string $status): string
    {
        if (in_array($status, $this->deliveryOnlyStatuses(), true) && $order->delivery_type !== 'delivery') {
            return 'This status is for delivery orders only. Use “ready” or “completed” for pickup and table orders.';
        }

        return 'This status change is not allowed for this order.';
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
            'payment_method' => $order->payment_method,
            'payment_status' => $order->payment_status,
            'currency' => $currency,
            'status' => $order->status,
            'assigned_driver_user_id' => $order->assigned_driver_user_id
                ? (int) $order->assigned_driver_user_id
                : null,
            'assigned_driver_name' => $order->assigned_driver_name,
            'assigned_driver_phone' => $order->assigned_driver_phone,
            'table_number' => $order->table_number,
            'notes' => $order->notes,
            'subtotal' => (float) ($order->subtotal ?? 0),
            'delivery_fee' => (float) ($order->delivery_fee ?? 0),
            'vat_enabled' => (bool) ($order->vat_enabled ?? false),
            'vat_label' => (string) ($order->vat_label ?? 'VAT'),
            'vat_percentage' => (float) ($order->vat_percentage ?? 0),
            'vat_amount' => (float) ($order->vat_amount ?? 0),
            'subtotal_before_vat' => (float) ($order->subtotal_before_vat ?? max(0, (float) ($order->subtotal ?? 0) - (float) ($order->discount_amount ?? 0))),
            'total_before_vat' => (float) ($order->total_before_vat ?? ((float) ($order->subtotal ?? 0) + (float) ($order->delivery_fee ?? 0) - (float) ($order->discount_amount ?? 0))),
            'vat_included_in_prices' => (bool) ($order->vat_included_in_prices ?? false),
            'total' => (float) ($order->total ?? 0),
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
                    'options' => method_exists($item, 'options')
                        ? $item->options->map(function ($option) {
                            return [
                                'id' => $option->id,
                                'name' => $option->name ?? null,
                                'option_name' => $option->option_name ?? null,
                                'group_name' => $option->group_name ?? null,
                                'price' => isset($option->price) ? (float) $option->price : null,
                            ];
                        })->values()
                        : [],
                ];
            })->values(),
            'payment_transaction' => $latestPaymentTransaction ? [
                'id' => $latestPaymentTransaction->id,
                'status' => $latestPaymentTransaction->status,
                'payment_method' => $latestPaymentTransaction->payment_method,
                'provider' => $latestPaymentTransaction->provider,
                'amount' => (float) ($latestPaymentTransaction->amount ?? 0),
                'currency' => $this->resolveTransactionCurrencyCode(
                    $latestPaymentTransaction,
                    $order->restaurant_id ? (int) $order->restaurant_id : null
                ),
                'reference' => $latestPaymentTransaction->reference,
                'proof_note' => $latestPaymentTransaction->proof_note,
                'proof_image_url' => app(PublicMediaStorage::class)->publicUrl($latestPaymentTransaction->proof_image),
                'verified_at' => $latestPaymentTransaction->verified_at,
            ] : null,
        ];
    }

    private function resolveRestaurantId($user): ?int
    {
        if (!$user) {
            return null;
        }

        if (strtolower((string) $user->role) === 'driver') {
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
}
