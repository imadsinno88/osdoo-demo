<?php

namespace App\Http\Controllers\Api;

use App\Events\OrderUpdated;
use App\Events\PublicOrderTrackingUpdated;
use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Item;
use App\Models\Option;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderItemOption;
use App\Models\PaymentMethod;
use App\Models\PaymentTransaction;
use App\Models\Restaurant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PublicOrderController extends Controller
{
    public function store(Request $request, $slug)
    {
        $restaurant = Restaurant::with('settings')
            ->where('slug', $slug)
            ->where('is_active', true)
            ->first();

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found',
            ], 404);
        }

        $settings = $restaurant->settings;

        $validated = $request->validate([
            'items' => 'required|array|min:1',
            'items.*.id' => 'required|integer|exists:items,id',
            'items.*.quantity' => 'required|integer|min:1',
            'items.*.selected_options' => 'nullable|array',
            'items.*.selected_options.*.id' => 'nullable|integer',
            'items.*.selected_options.*.name' => 'nullable|string|max:255',
            'items.*.selected_options.*.price' => 'nullable|numeric|min:0',

            'customer_name' => 'nullable|string|max:255',
            'customer_phone' => 'nullable|string|max:255',
            'customer_address' => 'nullable|string',

            'delivery_type' => 'required|in:table,pickup,delivery',
            'payment_method' => 'required|in:cash,whish_money,card',

            'notes' => 'nullable|string',
            'table_number' => 'nullable|string|max:50',
        ]);

        if (!($settings->accepts_orders ?? true)) {
            return response()->json([
                'success' => false,
                'message' => 'This restaurant is not accepting orders right now.',
            ], 422);
        }

        if (
            $validated['delivery_type'] === 'delivery' &&
            !($settings->enable_delivery ?? true)
        ) {
            return response()->json([
                'success' => false,
                'message' => 'Delivery is not available for this restaurant.',
            ], 422);
        }

        if (
            $validated['delivery_type'] === 'pickup' &&
            !($settings->enable_pickup ?? true)
        ) {
            return response()->json([
                'success' => false,
                'message' => 'Pickup is not available for this restaurant.',
            ], 422);
        }

        if (
            $validated['delivery_type'] === 'table' &&
            !($settings->enable_table_order ?? true)
        ) {
            return response()->json([
                'success' => false,
                'message' => 'Table ordering is not available for this restaurant.',
            ], 422);
        }

        $allowedPaymentMethods = $this->resolveAllowedOrderPaymentMethods($restaurant->id, $settings);

        if (!in_array($validated['payment_method'], $allowedPaymentMethods, true)) {
            return response()->json([
                'success' => false,
                'message' => 'Selected payment method is not available for this restaurant.',
            ], 422);
        }

        if (
            $validated['delivery_type'] === 'delivery' &&
            empty(trim((string) ($validated['customer_address'] ?? '')))
        ) {
            return response()->json([
                'success' => false,
                'message' => 'Customer address is required for delivery orders.',
            ], 422);
        }

        if (
            $validated['delivery_type'] === 'table' &&
            empty(trim((string) ($validated['table_number'] ?? '')))
        ) {
            return response()->json([
                'success' => false,
                'message' => 'Table number is required for table orders.',
            ], 422);
        }

        return DB::transaction(function () use ($validated, $restaurant, $settings) {
            $subtotal = 0;
            $preparedItems = [];

            foreach ($validated['items'] as $row) {
                $itemId = (int) ($row['id'] ?? 0);
                $quantity = max(1, (int) ($row['quantity'] ?? 1));

                $item = Item::query()
                    ->where('restaurant_id', $restaurant->id)
                    ->where('id', $itemId)
                    ->where('is_available', true)
                    ->first();

                if (!$item) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Invalid item',
                    ], 422);
                }

                $selectedOptions = $this->resolveSelectedOptionsForItem(
                    $restaurant->id,
                    $itemId,
                    $row['selected_options'] ?? []
                );

                if ($selectedOptions === null) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Invalid selected item option.',
                    ], 422);
                }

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

            $deliveryFee = $validated['delivery_type'] === 'delivery'
                ? round((float) ($settings->delivery_fee ?? 0), 2)
                : 0.00;

            $minimumOrder = round((float) ($settings->min_order ?? 0), 2);

            if ($minimumOrder > 0 && $subtotal < $minimumOrder) {
                return response()->json([
                    'success' => false,
                    'message' => 'Minimum order amount is not reached.',
                ], 422);
            }

            $total = round($subtotal + $deliveryFee, 2);

            $customer = $this->findOrCreateCustomer(
                $restaurant->id,
                $validated['customer_name'] ?? null,
                $validated['customer_phone'] ?? null,
                $validated['customer_address'] ?? null,
                $total
            );

            $order = Order::create([
                'restaurant_id' => $restaurant->id,
                'customer_id' => $customer?->id,
                'customer_name' => $this->nullableTrim($validated['customer_name'] ?? null),
                'customer_phone' => $this->nullableTrim($validated['customer_phone'] ?? null),
                'customer_address' => $validated['delivery_type'] === 'delivery'
                    ? $this->nullableTrim($validated['customer_address'] ?? null)
                    : null,
                'delivery_type' => $validated['delivery_type'],
                'payment_method' => $validated['payment_method'],
                'payment_status' => $validated['payment_method'] === 'cash' ? 'unpaid' : 'pending',
                'table_number' => $validated['delivery_type'] === 'table'
                    ? $this->nullableTrim($validated['table_number'] ?? null)
                    : null,
                'notes' => $this->nullableTrim($validated['notes'] ?? null),
                'order_number' => $this->generateOrderNumber(),
                'status' => 'pending',
                'subtotal' => $subtotal,
                'delivery_fee' => $deliveryFee,
                'total' => $total,
                'placed_at' => now(),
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
                        'price' => $option['price'],
                    ]);
                }
            }

            $paymentInstructions = $this->resolvePublicPaymentInstructions(
                $restaurant->id,
                $validated['payment_method'],
                $settings
            );

            $paymentTransaction = $this->createPaymentTransactionIfNeeded(
                $restaurant->id,
                $order,
                $validated['payment_method'],
                $total,
                $paymentInstructions
            );

            if ($customer) {
                $this->refreshCustomerStats($customer);
            }

            event(new OrderUpdated($order));
            event(new PublicOrderTrackingUpdated($order));

            return response()->json([
                'success' => true,
                'message' => 'Order placed successfully',
                'order_id' => $order->id,
                'order_number' => $order->order_number,
                'payment_instructions' => $paymentInstructions,
                'payment_transaction' => $paymentTransaction ? [
                    'id' => $paymentTransaction->id,
                    'status' => $paymentTransaction->status,
                    'payment_method' => $paymentTransaction->payment_method,
                    'provider' => $paymentTransaction->provider,
                    'amount' => (float) $paymentTransaction->amount,
                    'reference' => $paymentTransaction->reference,
                    'payment_link' => $paymentTransaction->payment_link,
                ] : null,
                'order' => [
                    'id' => $order->id,
                    'order_number' => $order->order_number,
                    'restaurant_id' => $order->restaurant_id,
                    'customer_id' => $order->customer_id,
                    'restaurant_name' => $restaurant->name,
                    'delivery_type' => $order->delivery_type,
                    'payment_method' => $order->payment_method,
                    'payment_status' => $order->payment_status,
                    'status' => $order->status,
                    'table_number' => $order->table_number,
                    'notes' => $order->notes,
                    'subtotal' => (float) $order->subtotal,
                    'delivery_fee' => (float) $order->delivery_fee,
                    'total' => (float) $order->total,
                ],
            ]);
        });
    }

    public function track($orderNumber)
    {
        $order = Order::with(['restaurant'])
            ->where('order_number', $orderNumber)
            ->first();

        if (!$order) {
            return response()->json([
                'success' => false,
                'message' => 'Order not found',
            ], 404);
        }

        $items = OrderItem::query()
            ->with('options')
            ->where('order_id', $order->id)
            ->get();

        $latestPaymentTransaction = PaymentTransaction::query()
            ->where('order_id', $order->id)
            ->latest()
            ->first();

        $normalizedStatus = $this->normalizeTrackingStatus($order->status);

        return response()->json([
            'success' => true,
            'order' => [
                'id' => $order->id,
                'restaurant_id' => $order->restaurant_id,
                'restaurant_name' => optional($order->restaurant)->name ?? 'Restaurant',
                'restaurant_slug' => optional($order->restaurant)->slug,
                'order_number' => $order->order_number,
                'delivery_type' => $order->delivery_type,
                'payment_method' => $order->payment_method,
                'payment_status' => $order->payment_status,
                'status' => $order->status,
                'normalized_status' => $normalizedStatus['key'],
                'status_label' => $normalizedStatus['label'],
                'status_progress' => $normalizedStatus['progress'],
                'customer_name' => $order->customer_name,
                'customer_phone' => $order->customer_phone,
                'customer_address' => $order->customer_address,
                'table_number' => $order->table_number,
                'notes' => $order->notes,
                'subtotal' => (float) ($order->subtotal ?? 0),
                'delivery_fee' => (float) ($order->delivery_fee ?? 0),
                'total' => (float) ($order->total ?? 0),
                'created_at' => $order->created_at,
                'payment_transaction' => $latestPaymentTransaction ? [
                    'id' => $latestPaymentTransaction->id,
                    'status' => $latestPaymentTransaction->status,
                    'payment_method' => $latestPaymentTransaction->payment_method,
                    'provider' => $latestPaymentTransaction->provider,
                    'amount' => (float) $latestPaymentTransaction->amount,
                    'reference' => $latestPaymentTransaction->reference,
                ] : null,
                'items' => $items->map(function ($item) {
                    return [
                        'id' => $item->id,
                        'item_name' => $item->item_name,
                        'quantity' => (int) $item->quantity,
                        'price' => (float) ($item->price ?? 0),
                        'unit_price' => (float) ($item->unit_price ?? $item->price ?? 0),
                        'total_price' => (float) ($item->total_price ?? (($item->price ?? 0) * ($item->quantity ?? 1))),
                        'subtotal' => (float) ($item->total_price ?? (($item->price ?? 0) * ($item->quantity ?? 1))),
                        'options' => $item->options->map(function ($option) {
                            return [
                                'id' => $option->id,
                                'option_name' => $option->option_name,
                                'name' => $option->option_name,
                                'price' => (float) ($option->price ?? 0),
                            ];
                        })->values(),
                    ];
                })->values(),
            ],
        ]);
    }

    private function createPaymentTransactionIfNeeded(
        int $restaurantId,
        Order $order,
        string $paymentMethod,
        float $amount,
        ?array $paymentInstructions
    ): ?PaymentTransaction {
        if ($paymentMethod === 'cash') {
            return null;
        }

        $provider = match ($paymentMethod) {
            'whish_money' => 'whish_money',
            'card' => 'montypay',
            default => 'manual',
        };

        return PaymentTransaction::create([
            'restaurant_id' => $restaurantId,
            'order_id' => $order->id,
            'payment_method' => $paymentMethod,
            'provider' => $provider,
            'status' => 'pending',
            'amount' => round($amount, 2),
            'currency' => 'USD',
            'reference' => 'PAY-' . strtoupper(Str::random(10)),
            'payment_link' => $paymentInstructions['payment_link'] ?? null,
            'meta' => [
                'order_number' => $order->order_number,
                'restaurant_id' => $restaurantId,
            ],
        ]);
    }

    private function findOrCreateCustomer(
        int $restaurantId,
        ?string $name,
        ?string $phone,
        ?string $address,
        float $orderTotal
    ): ?Customer {
        $cleanName = $this->nullableTrim($name);
        $cleanPhone = $this->nullableTrim($phone);
        $cleanAddress = $this->nullableTrim($address);

        if (!$cleanName && !$cleanPhone) {
            return null;
        }

        $customer = null;

        if ($cleanPhone) {
            $customer = Customer::query()
                ->where('restaurant_id', $restaurantId)
                ->where('phone', $cleanPhone)
                ->first();
        }

        if (!$customer) {
            return Customer::create([
                'restaurant_id' => $restaurantId,
                'name' => $cleanName,
                'phone' => $cleanPhone,
                'address' => $cleanAddress,
                'email' => null,
                'notes' => null,
                'tags' => null,
                'total_orders' => 1,
                'total_spent' => round($orderTotal, 2),
                'last_order_at' => now(),
                'is_guest' => true,
                'accepts_marketing' => false,
                'whatsapp_opt_in' => false,
            ]);
        }

        $updates = [];

        if ($cleanName && $customer->name !== $cleanName) {
            $updates['name'] = $cleanName;
        }

        if ($cleanAddress && $customer->address !== $cleanAddress) {
            $updates['address'] = $cleanAddress;
        }

        $updates['last_order_at'] = now();
        $updates['total_orders'] = (int) ($customer->total_orders ?? 0) + 1;
        $updates['total_spent'] = round((float) ($customer->total_spent ?? 0) + $orderTotal, 2);

        $customer->update($updates);

        return $customer->fresh();
    }

    private function resolveSelectedOptionsForItem(int $restaurantId, int $itemId, array $selectedOptions): ?array
    {
        $selectedIds = collect($selectedOptions)
            ->map(fn ($option) => (int) ($option['id'] ?? 0))
            ->filter(fn ($id) => $id > 0)
            ->unique()
            ->values();

        if ($selectedIds->isEmpty()) {
            return [];
        }

        $options = Option::query()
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
            return null;
        }

        return $selectedIds
            ->map(function ($id) use ($options) {
                $option = $options->get($id);

                return [
                    'name' => $option->name,
                    'price' => round((float) $option->price, 2),
                ];
            })
            ->values()
            ->all();
    }

    private function refreshCustomerStats(Customer $customer): void
    {
        $ordersQuery = Order::query()->where('customer_id', $customer->id);

        $customer->update([
            'total_orders' => $ordersQuery->count(),
            'total_spent' => round((float) $ordersQuery->sum('total'), 2),
            'last_order_at' => $ordersQuery->max('created_at') ?? now(),
        ]);
    }

    private function resolveAllowedOrderPaymentMethods(int $restaurantId, $settings): array
    {
        $types = PaymentMethod::query()
            ->where('restaurant_id', $restaurantId)
            ->where('is_active', true)
            ->pluck('type')
            ->map(fn ($type) => $this->normalizeStoredPaymentType($type))
            ->unique()
            ->values()
            ->all();

        $resolved = collect($types)
            ->map(function ($type) {
                return match ($type) {
                    'cod' => 'cash',
                    'whish_money' => 'whish_money',
                    'card' => 'card',
                    default => null,
                };
            })
            ->filter()
            ->values()
            ->all();

        if ((bool) ($settings->cash ?? true) && !in_array('cash', $resolved, true)) {
            $resolved[] = 'cash';
        }

        if ((bool) ($settings->whish_money ?? false) && !in_array('whish_money', $resolved, true)) {
            $resolved[] = 'whish_money';
        }

        if ((bool) ($settings->monty_pay ?? false) && !in_array('card', $resolved, true)) {
            $resolved[] = 'card';
        }

        if (empty($resolved)) {
            $resolved[] = 'cash';
        }

        return array_values(array_unique($resolved));
    }

    private function resolvePublicPaymentInstructions(int $restaurantId, string $orderPaymentMethod, $settings = null): ?array
    {
        $wantedStoredType = $this->mapOrderPaymentMethodToStoredType($orderPaymentMethod);

        if (!$wantedStoredType) {
            return null;
        }

        $method = PaymentMethod::query()
            ->where('restaurant_id', $restaurantId)
            ->where('is_active', true)
            ->get()
            ->first(function ($method) use ($wantedStoredType) {
                return $this->normalizeStoredPaymentType($method->type) === $wantedStoredType;
            });

        if (!$method) {
            return $this->resolveLegacyPaymentInstructions($orderPaymentMethod, $settings);
        }

        return [
            'name' => $method->name,
            'type' => $this->normalizeStoredPaymentType($method->type),
            'phone' => $method->phone,
            'account_name' => $method->account_name,
            'account_number' => $method->account_number,
            'instructions' => $method->instructions,
            'payment_link' => $method->payment_link,
        ];
    }

    private function resolveLegacyPaymentInstructions(string $orderPaymentMethod, $settings = null): ?array
    {
        if ($orderPaymentMethod !== 'whish_money' || !$settings || !($settings->whish_money ?? false)) {
            return null;
        }

        $phone = $settings->whatsapp ?: ($settings->phone ?? null);

        return [
            'name' => 'Whish Money',
            'type' => 'whish_money',
            'phone' => $phone,
            'account_name' => null,
            'account_number' => null,
            'instructions' => 'Please send your Whish Money payment to the restaurant contact number, then upload your payment proof for review.',
            'payment_link' => null,
        ];
    }

    private function mapOrderPaymentMethodToStoredType(string $value): ?string
    {
        return match ($value) {
            'cash' => 'cod',
            'whish_money' => 'whish_money',
            'card' => 'card',
            default => null,
        };
    }

    private function normalizeStoredPaymentType(?string $type): string
    {
        $value = strtolower(trim((string) $type));

        if (in_array($value, ['cod', 'cash', 'cash_on_delivery', 'cash on delivery'], true)) {
            return 'cod';
        }

        if (in_array($value, ['whish', 'whish money', 'whish_money'], true)) {
            return 'whish_money';
        }

        if (in_array($value, ['monty_pay', 'montypay', 'tap', 'tap_payments', 'tap payments', 'stripe', 'gateway', 'online_card', 'online-card', 'card_gateway', 'card'], true)) {
            return 'card';
        }

        return 'manual';
    }

    private function generateOrderNumber(): string
    {
        return 'OSD-' . now()->format('Ymd') . '-' . strtoupper(Str::random(6));
    }

    private function nullableTrim($value): ?string
    {
        if ($value === null) {
            return null;
        }

        $value = trim((string) $value);

        return $value === '' ? null : $value;
    }

    private function normalizeTrackingStatus(?string $status): array
    {
        $status = strtolower(trim((string) $status));

        return match ($status) {
            'pending' => [
                'key' => 'pending',
                'label' => 'Order Received',
                'progress' => 10,
            ],
            'confirmed' => [
                'key' => 'confirmed',
                'label' => 'Order Confirmed',
                'progress' => 25,
            ],
            'preparing' => [
                'key' => 'preparing',
                'label' => 'Preparing',
                'progress' => 50,
            ],
            'ready' => [
                'key' => 'ready',
                'label' => 'Ready',
                'progress' => 70,
            ],
            'out_for_delivery' => [
                'key' => 'out_for_delivery',
                'label' => 'Out for Delivery',
                'progress' => 85,
            ],
            'delivered' => [
                'key' => 'delivered',
                'label' => 'Delivered',
                'progress' => 100,
            ],
            'cancelled', 'canceled' => [
                'key' => 'cancelled',
                'label' => 'Cancelled',
                'progress' => 0,
            ],
            default => [
                'key' => 'pending',
                'label' => 'Processing',
                'progress' => 5,
            ],
        };
    }
}
