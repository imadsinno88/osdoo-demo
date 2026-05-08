<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StorePosOrderRequest;
use App\Models\PaymentTransaction;
use App\Models\Restaurant;
use App\Services\PlanEnforcement;
use App\Services\PosOrderBuilder;
use App\Support\ResolvesCurrency;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

/**
 * POS Phase 1 — owner-side POS order creation endpoint.
 *
 * This controller is intentionally small:
 *   - Resolves the authenticated user's restaurant using the exact same
 *     pattern used by OrderController (restaurant_id on users, falling back
 *     to owner_id / user_id on restaurants).
 *   - Delegates all pricing, validation and persistence to PosOrderBuilder.
 *   - Returns a response shape consistent with the rest of the dashboard
 *     order APIs so the frontend can reuse existing order helpers.
 *
 * It does NOT:
 *   - Alter or duplicate the public order flow.
 *   - Add a /pos/menu endpoint in this phase/step.
 *   - Handle card or whish_money payments.
 *   - Add feature-flag gating middleware (Phase 1 Step 2).
 */
class PosOrderController extends Controller
{
    use ResolvesCurrency;

    public function store(StorePosOrderRequest $request, PosOrderBuilder $builder)
    {
        $user = $request->user();
        $restaurantId = $this->resolveRestaurantId($user);

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'No restaurant context found for this user.',
            ], 422);
        }

        $restaurant = Restaurant::query()
            ->with('activeSubscription.plan')
            ->find($restaurantId);

        if (! $restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found.',
            ], 404);
        }

        $denied = PlanEnforcement::ensureHasFeature(
            $restaurant,
            'pos',
            'Upgrade your plan to use Point of Sale.'
        );
        if ($denied) {
            return $denied;
        }

        $result = $builder->build($user, $restaurantId, $request->validated());

        if (!($result['ok'] ?? false) || !$result['order']) {
            return response()->json([
                'success' => false,
                'message' => $result['message'] ?? 'Failed to create POS order.',
            ], (int) ($result['status'] ?? 422));
        }

        return response()->json([
            'success' => true,
            'message' => 'POS order created successfully.',
            'order' => $this->transformOrder($result['order']),
        ], (int) ($result['status'] ?? 201));
    }

    private function transformOrder($order): array
    {
        $latestPaymentTransaction = PaymentTransaction::query()
            ->where('order_id', $order->id)
            ->latest()
            ->first();
        $currency = $this->resolveOrderCurrencyCode($order, $latestPaymentTransaction);

        return [
            'id' => $order->id,
            'order_number' => $order->order_number,
            'customer_id' => $order->customer_id,
            'customer_name' => $order->customer_name,
            'customer_phone' => $order->customer_phone,
            'delivery_type' => $order->delivery_type,
            'payment_method' => $order->payment_method,
            'payment_status' => $order->payment_status,
            'currency' => $currency,
            'status' => $order->status,
            'table_number' => $order->table_number,
            'notes' => $order->notes,
            'subtotal' => (float) ($order->subtotal ?? 0),
            'discount_type' => $order->discount_type ?? 'fixed',
            'discount_value' => isset($order->discount_value) ? (float) $order->discount_value : 0.0,
            'discount_amount' => (float) ($order->discount_amount ?? 0),
            'delivery_fee' => (float) ($order->delivery_fee ?? 0),
            'vat_enabled' => (bool) ($order->vat_enabled ?? false),
            'vat_label' => (string) ($order->vat_label ?? 'VAT'),
            'vat_percentage' => (float) ($order->vat_percentage ?? 0),
            'vat_amount' => (float) ($order->vat_amount ?? 0),
            'subtotal_before_vat' => (float) ($order->subtotal_before_vat ?? (float) ($order->subtotal ?? 0)),
            'total_before_vat' => (float) ($order->total_before_vat ?? ((float) ($order->subtotal ?? 0) + (float) ($order->delivery_fee ?? 0))),
            'vat_included_in_prices' => (bool) ($order->vat_included_in_prices ?? false),
            'total' => (float) ($order->total ?? 0),
            'source' => $order->source ?? null,
            'served_by_user_id' => $order->served_by_user_id ?? null,
            'cash_received' => isset($order->cash_received) ? (float) $order->cash_received : null,
            'cash_change' => isset($order->cash_change) ? (float) $order->cash_change : null,
            'created_at' => $order->created_at,
            'items' => $order->items->map(function ($item) {
                return [
                    'id' => $item->id,
                    'name' => $item->item_name,
                    'item_name' => $item->item_name,
                    'quantity' => (int) ($item->quantity ?? 1),
                    'unit_price' => (float) ($item->unit_price ?? $item->price ?? 0),
                    'price' => (float) ($item->price ?? 0),
                    'total_price' => (float) ($item->total_price ?? (($item->price ?? 0) * ($item->quantity ?? 1))),
                    'subtotal' => (float) ($item->total_price ?? (($item->price ?? 0) * ($item->quantity ?? 1))),
                    'options' => $item->options->map(function ($option) {
                        return [
                            'id' => $option->id,
                            'name' => $option->option_name ?? null,
                            'option_name' => $option->option_name ?? null,
                            'group_name' => $option->group_name ?? null,
                            'price' => isset($option->price) ? (float) $option->price : null,
                        ];
                    })->values(),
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
