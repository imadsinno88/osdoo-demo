<?php

namespace App\Http\Controllers\Api;

use App\Events\OrderUpdated;
use App\Events\PublicOrderTrackingUpdated;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Models\Restaurant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class OrderController extends Controller
{
    public function index(Request $request)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'No restaurant context found for this user.',
            ], 422);
        }

        $search = trim((string) $request->query('search', ''));
        $status = trim((string) $request->query('status', ''));
        $type = trim((string) $request->query('type', ''));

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
            'status' => 'required|in:pending,confirmed,preparing,ready,out_for_delivery,completed,cancelled',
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

        $order->status = $validated['status'];
        $order->save();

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

    private function transformOrder(Order $order): array
    {
        $latestPaymentTransaction = PaymentTransaction::query()
            ->where('order_id', $order->id)
            ->latest()
            ->first();

        return [
            'id' => $order->id,
            'order_number' => $order->order_number,
            'customer_name' => $order->customer_name,
            'customer_phone' => $order->customer_phone,
            'customer_address' => $order->customer_address,
            'delivery_type' => $order->delivery_type,
            'payment_method' => $order->payment_method,
            'payment_status' => $order->payment_status,
            'status' => $order->status,
            'table_number' => $order->table_number,
            'notes' => $order->notes,
            'subtotal' => (float) ($order->subtotal ?? 0),
            'delivery_fee' => (float) ($order->delivery_fee ?? 0),
            'total' => (float) ($order->total ?? 0),
            'created_at' => $order->created_at,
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
                'reference' => $latestPaymentTransaction->reference,
                'proof_note' => $latestPaymentTransaction->proof_note,
                'proof_image_url' => $latestPaymentTransaction->proof_image
                    ? asset('storage/' . $latestPaymentTransaction->proof_image)
                    : null,
                'verified_at' => $latestPaymentTransaction->verified_at,
            ] : null,
        ];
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
}
