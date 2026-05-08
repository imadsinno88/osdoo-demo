<?php

namespace App\Services;

use App\Events\OrderUpdated;
use App\Models\Customer;
use App\Models\Item;
use App\Models\Option;
use App\Models\OptionGroup;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderItemOption;
use App\Models\PaymentTransaction;
use App\Models\Setting;
use App\Support\VatSupport;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * POS Phase 1 — server-side order builder.
 *
 * This service encapsulates the POS order creation pipeline:
 *   - Re-prices every line from the DB (never trusts client-sent prices).
 *   - Validates items and selected options against the current restaurant.
 *   - Persists Order + OrderItem + OrderItemOption inside a single
 *     DB transaction.
 *   - Emits the same realtime events used by the public order flow so that
 *     /dashboard/orders and /track-order remain functional without any
 *     changes to those pages.
 *
 * Strict scope:
 *   - Cash or unpaid only.
 *   - No delivery fee, no public slug, no payment transaction record.
 *   - No schedule / open-now gate — POS is operated by the owner on-site.
 *
 * POS MODE:
 * - Cash only
 * - No inventory
 * - No public tracking
 * - Designed for quick counter sales
 *
 * Cross-tenant safety: every query is scoped by restaurant_id, resolved
 * server-side from the authenticated user; client-provided identifiers are
 * re-verified against that scope.
 */
class PosOrderBuilder
{
    /**
     * Build + persist a POS order and return a result array:
     *   [ 'ok' => bool, 'status' => int, 'order' => ?Order, 'message' => ?string ]
     */
    public function build(User $user, int $restaurantId, array $validated): array
    {
        $paymentStatus = (string) ($validated['payment_status'] ?? 'unpaid');
        $paymentMethod = (string) ($validated['payment_method'] ?? 'cash');

        return DB::transaction(function () use ($user, $restaurantId, $validated, $paymentStatus, $paymentMethod) {
            $subtotal = 0.0;
            $preparedItems = [];

            foreach ($validated['items'] as $row) {
                $itemId = (int) ($row['id'] ?? 0);
                $quantity = max(1, (int) ($row['quantity'] ?? 1));

                $item = Item::query()
                    ->where('restaurant_id', $restaurantId)
                    ->where('id', $itemId)
                    ->where('is_available', true)
                    ->first();

                if (!$item) {
                    return [
                        'ok' => false,
                        'status' => 422,
                        'order' => null,
                        'message' => 'Invalid item for this restaurant.',
                    ];
                }

                $selectionResult = $this->resolveSelectedOptionsForItem(
                    $restaurantId,
                    $itemId,
                    $row['selected_options'] ?? []
                );

                if (!($selectionResult['ok'] ?? false)) {
                    return [
                        'ok' => false,
                        'status' => 422,
                        'order' => null,
                        'message' => (string) ($selectionResult['message'] ?? 'Invalid selected item option.'),
                    ];
                }
                $selectedOptions = $selectionResult['options'] ?? [];

                $basePrice = round((float) $item->price, 2);
                $optionsTotal = round(array_sum(array_map(
                    fn ($option) => (float) $option['price'],
                    $selectedOptions
                )), 2);
                $unitPrice = round($basePrice + $optionsTotal, 2);
                $lineTotal = round($unitPrice * $quantity, 2);

                $subtotal += $lineTotal;

                $preparedItems[] = [
                    'item_name' => $item->name,
                    'quantity' => $quantity,
                    'price' => $unitPrice,
                    'unit_price' => $unitPrice,
                    'total_price' => $lineTotal,
                    'options' => $selectedOptions,
                ];
            }

            $subtotal = round($subtotal, 2);
            $deliveryFee = 0.0;
            $discountType = (string) ($validated['discount_type'] ?? 'fixed');
            if (!in_array($discountType, ['fixed', 'percent'], true)) {
                $discountType = 'fixed';
            }
            $discountValueRaw = round((float) ($validated['discount_value'] ?? 0), 2);
            $discountValue = max(0, $discountValueRaw);
            $discountAmount = $discountType === 'percent'
                ? round($subtotal * (min(100, $discountValue) / 100), 2)
                : $discountValue;
            $discountAmount = round(min($subtotal, max(0, $discountAmount)), 2);
            $discountedSubtotal = round(max(0, $subtotal - $discountAmount), 2);
            $vatSettings = Setting::query()
                ->where('restaurant_id', $restaurantId)
                ->first();
            $vatConfig = VatSupport::resolveConfig($vatSettings);
            $vatComputation = VatSupport::calculate(
                $discountedSubtotal,
                $deliveryFee,
                (bool) ($vatConfig['vat_enabled'] ?? false),
                (float) ($vatConfig['vat_percentage'] ?? 0),
                (bool) ($vatConfig['vat_included_in_prices'] ?? false)
            );
            $total = round((float) ($vatComputation['total'] ?? 0), 2);

            $cashReceived = null;
            $cashChange = null;

            if ($paymentStatus === 'paid') {
                $cashReceived = isset($validated['cash_received'])
                    ? round((float) $validated['cash_received'], 2)
                    : $total;

                if ($cashReceived + 0.0001 < $total) {
                    return [
                        'ok' => false,
                        'status' => 422,
                        'order' => null,
                        'message' => 'Cash received is less than the total due.',
                    ];
                }

                $cashChange = round(max($cashReceived - $total, 0), 2);
            }

            $customerId = $this->resolveCustomerId($restaurantId, $validated['customer_id'] ?? null);
            $deliveryType = (string) ($validated['delivery_type'] ?? 'table');
            if (!in_array($deliveryType, ['table', 'pickup', 'delivery'], true)) {
                $deliveryType = 'table';
            }

            $tableLabel = $deliveryType === 'table'
                ? ($this->nullableTrim($validated['table_label'] ?? null) ?: 'POS')
                : null;

            $customer = null;
            if ($customerId) {
                $customer = Customer::query()
                    ->where('restaurant_id', $restaurantId)
                    ->where('id', $customerId)
                    ->first();
            }

            $customerName = $this->nullableTrim($validated['customer_name'] ?? null);
            $customerPhone = $this->nullableTrim($validated['customer_phone'] ?? null);
            $customerAddress = $this->nullableTrim($validated['customer_address'] ?? null);
            $deliveryNotes = $this->nullableTrim($validated['delivery_notes'] ?? null);

            if ($deliveryType === 'delivery' && $customer) {
                $customerName = $customerName ?: $this->nullableTrim($customer->name ?? null);
                $customerPhone = $customerPhone ?: $this->nullableTrim($customer->phone ?? null);
                $customerAddress = $customerAddress ?: $this->nullableTrim($customer->address ?? null);
            }

            $orderNotes = $this->nullableTrim($validated['notes'] ?? null);
            if ($deliveryType === 'delivery' && $deliveryNotes) {
                $orderNotes = trim(($orderNotes ? $orderNotes . PHP_EOL : '') . 'Delivery: ' . $deliveryNotes);
            }
            $nextOrderNumber = $this->nextRestaurantOrderNumber($restaurantId);

            $order = Order::create([
                'restaurant_id' => $restaurantId,
                'customer_id' => $customerId,
                'customer_name' => $customerName,
                'customer_phone' => $customerPhone,
                'customer_address' => $customerAddress,
                'delivery_type' => $deliveryType,
                'payment_method' => $paymentMethod,
                'payment_status' => $paymentStatus === 'paid' ? 'paid' : 'unpaid',
                'table_number' => $tableLabel,
                'notes' => $orderNotes,
                'order_number' => (string) $nextOrderNumber,
                'status' => $paymentStatus === 'paid' ? 'completed' : 'confirmed',
                'subtotal' => $subtotal,
                'delivery_fee' => $deliveryFee,
                'discount_type' => $discountType,
                'discount_value' => $discountValue,
                'discount_amount' => $discountAmount,
                'vat_enabled' => (bool) ($vatConfig['vat_enabled'] ?? false),
                'vat_label' => (string) ($vatConfig['vat_label'] ?? 'VAT'),
                'vat_percentage' => (float) ($vatConfig['vat_percentage'] ?? 0),
                'vat_amount' => (float) ($vatComputation['vat_amount'] ?? 0),
                'subtotal_before_vat' => (float) ($vatComputation['subtotal_before_vat'] ?? $discountedSubtotal),
                'total_before_vat' => (float) ($vatComputation['total_before_vat'] ?? $discountedSubtotal),
                'vat_included_in_prices' => (bool) ($vatConfig['vat_included_in_prices'] ?? false),
                'total' => $total,
                'source' => 'pos',
                'served_by_user_id' => $user->id,
                'cash_received' => $cashReceived,
                'cash_change' => $cashChange,
            ]);

            foreach ($preparedItems as $preparedItem) {
                $orderItem = OrderItem::create([
                    'order_id' => $order->id,
                    'item_name' => $preparedItem['item_name'],
                    'quantity' => $preparedItem['quantity'],
                    'price' => $preparedItem['price'],
                    'unit_price' => $preparedItem['unit_price'],
                    'total_price' => $preparedItem['total_price'],
                ]);

                foreach ($preparedItem['options'] as $option) {
                    OrderItemOption::create([
                        'order_item_id' => $orderItem->id,
                        'option_name' => $option['name'],
                        'group_name' => $option['group_name'] ?? null,
                        'price' => $option['price'],
                    ]);
                }
            }

            if ($order->payment_status === 'paid') {
                $order->paymentTransactions()->create([
                    'restaurant_id'  => $order->restaurant_id,
                    'amount'         => $order->total,
                    'status'         => 'verified',
                    'payment_method' => $paymentMethod,
                    'notes'          => 'POS direct payment',
                ]);
            }

            $order->refresh()->load(['items.options']);

            event(new OrderUpdated($order));

            return [
                'ok' => true,
                'status' => 201,
                'order' => $order,
                'message' => null,
            ];
        });
    }

    /**
     * Validate selected option ids against the current restaurant and item.
     * Mirrors the public flow so POS cannot bypass item-to-group bindings.
     */
    private function resolveSelectedOptionsForItem(int $restaurantId, int $itemId, array $selectedOptions): array
    {
        $itemGroups = OptionGroup::query()
            ->where('restaurant_id', $restaurantId)
            ->whereHas('items', function ($itemsQuery) use ($itemId) {
                $itemsQuery->where('items.id', $itemId);
            })
            ->get(['id', 'name', 'is_required', 'min_select', 'max_select']);

        $selectedIds = collect($selectedOptions)
            ->map(fn ($option) => (int) ($option['id'] ?? 0))
            ->filter(fn ($id) => $id > 0)
            ->unique()
            ->values();

        if ($selectedIds->isEmpty()) {
            foreach ($itemGroups as $group) {
                $required = (bool) ($group->is_required ?? false);
                $minRaw = (int) ($group->min_select ?? 0);
                $minRequired = max($minRaw, $required ? 1 : 0, 0);

                if ($minRequired > 0) {
                    return [
                        'ok' => false,
                        'options' => [],
                        'message' => 'Please select required options',
                    ];
                }
            }

            return [
                'ok' => true,
                'options' => [],
                'message' => null,
            ];
        }

        $options = Option::query()
            ->with('group')
            ->whereIn('id', $selectedIds->all())
            ->whereHas('group', function ($query) use ($restaurantId, $itemId) {
                $query
                    ->where('restaurant_id', $restaurantId)
                    ->whereHas('items', function ($itemsQuery) use ($itemId) {
                        $itemsQuery->where('items.id', $itemId);
                    });
            })
            ->get()
            ->keyBy('id');

        if ($options->count() !== $selectedIds->count()) {
            return [
                'ok' => false,
                'options' => [],
                'message' => 'Invalid selected item option.',
            ];
        }

        $countsByGroup = [];
        foreach ($selectedIds as $id) {
            $groupId = (int) ($options->get($id)?->group_id ?? 0);
            if ($groupId <= 0) {
                continue;
            }
            $countsByGroup[$groupId] = (int) ($countsByGroup[$groupId] ?? 0) + 1;
        }

        foreach ($itemGroups as $group) {
            $groupId = (int) ($group->id ?? 0);
            if ($groupId <= 0) {
                continue;
            }

            $required = (bool) ($group->is_required ?? false);
            $minRaw = (int) ($group->min_select ?? 0);
            $maxRaw = (int) ($group->max_select ?? 0);
            $minRequired = max($minRaw, $required ? 1 : 0, 0);
            $maxAllowed = $maxRaw > 0 ? $maxRaw : null;
            $selectedCount = (int) ($countsByGroup[$groupId] ?? 0);

            if ($selectedCount < $minRequired) {
                return [
                    'ok' => false,
                    'options' => [],
                    'message' => 'Please select required options',
                ];
            }

            if ($maxAllowed !== null && $selectedCount > $maxAllowed) {
                return [
                    'ok' => false,
                    'options' => [],
                    'message' => 'Too many options selected for one modifier group.',
                ];
            }
        }

        $normalizedOptions = $selectedIds
            ->map(function ($id) use ($options) {
                $option = $options->get($id);

                return [
                    'name' => $option->name,
                    'group_name' => $option->group?->name,
                    'price' => round((float) $option->price, 2),
                ];
            })
            ->values()
            ->all();

        return [
            'ok' => true,
            'options' => $normalizedOptions,
            'message' => null,
        ];
    }

    private function resolveCustomerId(int $restaurantId, $rawId): ?int
    {
        if ($rawId === null || $rawId === '') {
            return null;
        }

        $id = (int) $rawId;

        if ($id <= 0) {
            return null;
        }

        $exists = Customer::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->exists();

        return $exists ? $id : null;
    }

    /**
     * Generate the next order number for a restaurant, guaranteed to be
     * globally unique against the orders_order_number_unique constraint.
     *
     * Three failure modes fixed vs. the original implementation:
     *
     * 1. Non-numeric order_number values (e.g. "OSD-20260429-1001" from
     *    other order sources) caused ctype_digit() to return false, making
     *    the fallback always return 1001 — a value that already existed.
     *
     * 2. The lockForUpdate() was scoped to the current restaurant, so it
     *    could not see numbers already claimed by other restaurants, making
     *    cross-tenant collisions invisible.
     *
     * 3. When no orders existed for a restaurant, lockForUpdate() locked
     *    nothing — concurrent requests both read null, both returned 1001,
     *    and the second INSERT hit the duplicate-key violation.
     *
     * Fix: derive the candidate from the highest purely-numeric order_number
     * used by this restaurant, then walk forward globally until a free slot
     * is confirmed. The DB unique constraint remains the final safety net.
     */
    private function nextRestaurantOrderNumber(int $restaurantId): int
    {
        // Lock all existing rows for this restaurant to block concurrent
        // readers of the same restaurant from racing to the same candidate.
        $maxForRestaurant = Order::query()
            ->where('restaurant_id', $restaurantId)
            ->lockForUpdate()
            ->pluck('order_number')
            ->map(fn ($raw) => ctype_digit(trim((string) $raw)) ? (int) $raw : 0)
            ->max() ?? 0;

        $candidate = max((int) $maxForRestaurant + 1, 1001);

        // Walk forward until the candidate is globally free.
        // This resolves cross-restaurant collisions and any gap left by
        // non-numeric order numbers that live in the same unique index.
        while (Order::where('order_number', (string) $candidate)->exists()) {
            $candidate++;
        }

        return $candidate;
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
