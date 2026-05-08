<?php

namespace App\Http\Controllers\Api;

use App\Events\OrderUpdated;
use App\Events\PublicOrderTrackingUpdated;
use App\Http\Controllers\Controller;
use App\Models\Address;
use App\Models\Customer;
use App\Models\Item;
use App\Models\Option;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderItemOption;
use App\Models\PaymentMethod;
use App\Models\PaymentTransaction;
use App\Models\PlatformSetting;
use App\Models\PromoCode;
use App\Models\Restaurant;
use App\Support\ResolvesCurrency;
use App\Support\HaversineKm;
use App\Support\VatSupport;
use App\Services\DriverAssignmentService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class PublicOrderController extends Controller
{
    use ResolvesCurrency;

    public function store(Request $request, $slug)
    {
        // Contract reference: docs/ADDRESS-DATA-CONTRACT.md (sections 4, 5, 6).
        // Accept additive + legacy address keys, then persist a stable order snapshot.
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

        if (! $restaurant->isApproved()) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found',
            ], 404);
        }

        $settings = $restaurant->settings;

        $validated = $request->validate([
            'items' => 'required|array|min:1|max:50',
            'items.*.id' => 'required|integer|exists:items,id',
            'items.*.quantity' => 'required|integer|min:1|max:100',
            'items.*.selected_options' => 'nullable|array',
            'items.*.selected_options.*.id' => 'nullable|integer',

            'customer_name' => 'nullable|string|max:255',
            'customer_phone' => 'nullable|string|max:255',
            'customer_email' => 'nullable|email|max:255',
            'customer_address' => 'nullable|string',
            'delivery_address' => 'nullable|string',
            'delivery_address_line' => 'nullable|string|max:500',
            'delivery_city' => 'nullable|string|max:255',
            'delivery_instructions' => 'nullable|string|max:2000',
            'delivery_note' => 'nullable|string|max:2000',
            'receiver_name' => 'nullable|string|max:255',
            'receiver_phone' => 'nullable|string|max:255',
            'street' => 'nullable|string|max:255',
            'delivery_street' => 'nullable|string|max:255',
            'building' => 'nullable|string|max:255',
            'delivery_building' => 'nullable|string|max:255',
            'apartment' => 'nullable|string|max:255',
            'delivery_apartment' => 'nullable|string|max:255',
            'delivery_floor' => 'nullable|string|max:255',

            // Saved address for authenticated customers only (validated for ownership below).
            'address_id' => 'nullable|integer|min:1',

            'delivery_type' => 'required|in:table,pickup,delivery',
            'payment_method' => 'required|in:cash,whish_money,card',

            'notes' => 'nullable|string',
            'table_number' => 'nullable|string|max:50',

            // Optional GPS from browser (delivery only, ignored when address_id is used).
            'delivery_lat' => 'nullable|numeric|between:-90,90',
            'delivery_lng' => 'nullable|numeric|between:-180,180',
            'delivery_latitude' => 'nullable|numeric|between:-90,90',
            'delivery_longitude' => 'nullable|numeric|between:-180,180',
            'customer_latitude' => 'nullable|numeric|between:-90,90',
            'customer_longitude' => 'nullable|numeric|between:-180,180',
            'customer_lat' => 'nullable|numeric|between:-90,90',
            'customer_lng' => 'nullable|numeric|between:-180,180',

            // Optional promo code. When present, it is validated against
            // the restaurant's PromoCode records and the discount is
            // computed on the server (never trusted from the client).
            'promo_code' => 'nullable|string|max:64',
        ]);

        $authUser = Auth::guard('sanctum')->user();

        $addressSnapshot = [];
        if ($authUser && !empty($validated['address_id'])) {
            $selectedAddress = Address::query()
                ->where('id', (int) $validated['address_id'])
                ->where('user_id', $authUser->id)
                ->first();

            if (!$selectedAddress) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid or unknown saved address.',
                ], 422);
            }

            $addressSnapshot = Order::deliverySnapshotFromAddress($selectedAddress);
        }

        $effectiveCustomerAddress = $this->nullableTrim($validated['customer_address'] ?? null);
        $deliveryAddressText = $this->nullableTrim($validated['delivery_address'] ?? null);
        $deliveryAddressLine = $this->nullableTrim($validated['delivery_address_line'] ?? null);
        $deliveryCity = $this->nullableTrim($validated['delivery_city'] ?? null);
        $deliveryNoteText = $this->nullableTrim($validated['delivery_note'] ?? null);
        $deliveryFloor = $this->nullableTrim($validated['delivery_floor'] ?? null);

        if ($deliveryAddressLine === null && $deliveryAddressText !== null) {
            $deliveryAddressLine = $deliveryAddressText;
        }
        if ($effectiveCustomerAddress === null && $deliveryAddressText !== null) {
            $effectiveCustomerAddress = $deliveryAddressText;
        }
        if ($effectiveCustomerAddress === null && $deliveryAddressLine !== null) {
            $effectiveCustomerAddress = $deliveryAddressLine;
        }
        if (
            $effectiveCustomerAddress === null
            && !empty($addressSnapshot['delivery_address_line'])
        ) {
            $effectiveCustomerAddress = $this->nullableTrim(
                $addressSnapshot['delivery_address_line']
            );
        }

        if (!$this->computeOpenNow($restaurant)) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant is currently closed',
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
            $effectiveCustomerAddress === null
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

        return $this->runStoreTransaction(function () use (
            $validated,
            $restaurant,
            $settings,
            $authUser,
            $addressSnapshot,
            $effectiveCustomerAddress,
            $deliveryAddressLine,
            $deliveryCity,
            $deliveryNoteText,
            $deliveryFloor
        ) {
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
                    'item_id' => (int) $item->id,
                    'item_name' => $item->name,
                    'quantity' => $quantity,
                    'price' => $unitPrice,
                    'unit_price' => $unitPrice,
                    'total_price' => $lineTotal,
                    'options' => $selectedOptions,
                ];
            }

            $subtotal = round($subtotal, 2);

            $deliveryComputation = $this->resolveDeliveryFeeComputation(
                $validated,
                $restaurant,
                $settings,
                $addressSnapshot
            );

            if (($deliveryComputation['blocked'] ?? false) === true) {
                return response()->json([
                    'success' => false,
                    'message' => (string) ($deliveryComputation['message'] ?? 'Delivery is not available for this location.'),
                ], 422);
            }

            $deliveryFee = (float) ($deliveryComputation['delivery_fee'] ?? 0.0);
            $currency = $this->resolveSettingsCurrency($settings);

            $minimumOrder = round((float) ($settings->min_order ?? 0), 2);

            if ($minimumOrder > 0 && $subtotal < $minimumOrder) {
                return response()->json([
                    'success' => false,
                    'message' => 'Minimum order amount is not reached.',
                ], 422);
            }

            // Promo code — optional, validated server-side.
            //
            // Integration rules:
            //   - Discount is computed against the SUBTOTAL only
            //     (items), NOT the delivery fee. Matches what the
            //     grocery checkout preview validates against.
            //   - If any validation fails (expired, inactive, usage
            //     limit, min_order) we return 422 so the customer
            //     can fix the code and retry. No partial save.
            //   - Orders WITHOUT `promo_code` stay on the exact same
            //     code path as before (discount = 0, no DB hit).
            $promoCodeInput = $this->nullableTrim($validated['promo_code'] ?? null);
            $discountAmount = 0.00;
            $appliedPromo = null;

            if ($promoCodeInput !== null) {
                $promoResult = PromoCode::resolveForApply(
                    (int) $restaurant->id,
                    $promoCodeInput,
                    (float) $subtotal
                );

                if ($promoResult['status'] !== 'ok') {
                    return response()->json([
                        'success' => false,
                        'message' => $promoResult['message'] ?? 'Invalid promo code.',
                    ], $promoResult['http_status'] ?? 422);
                }

                $appliedPromo = $promoResult['promo'];
                $discountAmount = round((float) $promoResult['discount'], 2);
            }

            $taxableSubtotal = round(max(0.0, $subtotal - $discountAmount), 2);
            $vatConfig = VatSupport::resolveConfig($settings);
            $vatComputation = VatSupport::calculate(
                $taxableSubtotal,
                $deliveryFee,
                (bool) ($vatConfig['vat_enabled'] ?? false),
                (float) ($vatConfig['vat_percentage'] ?? 0),
                (bool) ($vatConfig['vat_included_in_prices'] ?? false)
            );
            $total = round((float) ($vatComputation['total'] ?? 0), 2);

            $addressForRestaurantCustomer = $validated['delivery_type'] === 'delivery'
                ? $effectiveCustomerAddress
                : $this->nullableTrim($validated['customer_address'] ?? null);

            $receiverName = $this->nullableTrim($validated['receiver_name'] ?? null);
            $receiverPhone = $this->nullableTrim($validated['receiver_phone'] ?? null);
            $resolvedCustomerName =
                $validated['delivery_type'] === 'delivery' && $receiverName !== null
                    ? $receiverName
                    : $this->nullableTrim($validated['customer_name'] ?? null);
            $resolvedCustomerPhone =
                $validated['delivery_type'] === 'delivery' && $receiverPhone !== null
                    ? $receiverPhone
                    : $this->nullableTrim($validated['customer_phone'] ?? null);

            $deliveryInstructions =
                $this->nullableTrim($validated['delivery_instructions'] ?? null)
                ?? $deliveryNoteText;
            $street =
                $this->nullableTrim($validated['delivery_street'] ?? null)
                ?? $this->nullableTrim($validated['street'] ?? null)
                ?? $deliveryAddressLine;
            $building =
                $this->nullableTrim($validated['delivery_building'] ?? null)
                ?? $this->nullableTrim($validated['building'] ?? null);
            $apartment =
                $this->nullableTrim($validated['delivery_apartment'] ?? null)
                ?? $this->nullableTrim($validated['apartment'] ?? null)
                ?? $deliveryFloor;
            $addressLine =
                $deliveryAddressLine ??
                $street ??
                $effectiveCustomerAddress;

            $customer = $this->findOrCreateCustomer(
                $restaurant->id,
                $resolvedCustomerName,
                $resolvedCustomerPhone,
                $addressForRestaurantCustomer,
                $total
            );
            $customer = $this->resolveRestaurantOwnedCustomer($customer, (int) $restaurant->id);

            $geoFromRequest = [];
            if (
                ($validated['delivery_type'] ?? '') === 'delivery'
                && empty($validated['address_id'] ?? null)
                && isset($deliveryComputation['customer_lat'], $deliveryComputation['customer_lng'])
            ) {
                $geoFromRequest['delivery_lat'] = round((float) $deliveryComputation['customer_lat'], 7);
                $geoFromRequest['delivery_lng'] = round((float) $deliveryComputation['customer_lng'], 7);
            }

            $order = Order::create(array_merge(
                [
                'restaurant_id' => $restaurant->id,
                'user_id' => $authUser?->id,
                'customer_id' => $customer?->id,
                'customer_name' => $resolvedCustomerName,
                'customer_phone' => $resolvedCustomerPhone,
                'customer_email' => $this->nullableTrim($validated['customer_email'] ?? null),
                'customer_address' => $validated['delivery_type'] === 'delivery'
                    ? $effectiveCustomerAddress
                    : null,
                'delivery_address_line' => $validated['delivery_type'] === 'delivery'
                    ? $addressLine
                    : null,
                'delivery_city' => $validated['delivery_type'] === 'delivery'
                    ? $deliveryCity
                    : null,
                'delivery_building' => $validated['delivery_type'] === 'delivery'
                    ? $building
                    : null,
                'delivery_floor' => $validated['delivery_type'] === 'delivery'
                    ? $apartment
                    : null,
                'delivery_note' => $validated['delivery_type'] === 'delivery'
                    ? $deliveryInstructions
                    : null,
                'delivery_type' => $validated['delivery_type'],
                'payment_method' => $validated['payment_method'],
                'payment_status' => $validated['payment_method'] === 'cash' ? 'unpaid' : 'pending',
                'table_number' => $validated['delivery_type'] === 'table'
                    ? $this->nullableTrim($validated['table_number'] ?? null)
                    : null,
                'notes' => $this->nullableTrim($validated['notes'] ?? null),
                'order_number' => $this->generateOrderNumber(),
                'order_access_token' => bin2hex(random_bytes(32)),
                'status' => 'pending',
                'source' => 'qr_public',
                'subtotal' => $subtotal,
                'delivery_fee' => $deliveryFee,
                'vat_enabled' => (bool) ($vatConfig['vat_enabled'] ?? false),
                'vat_label' => (string) ($vatConfig['vat_label'] ?? 'VAT'),
                'vat_percentage' => (float) ($vatConfig['vat_percentage'] ?? 0),
                'vat_amount' => (float) ($vatComputation['vat_amount'] ?? 0),
                'subtotal_before_vat' => (float) ($vatComputation['subtotal_before_vat'] ?? $taxableSubtotal),
                'total_before_vat' => (float) ($vatComputation['total_before_vat'] ?? ($taxableSubtotal + $deliveryFee)),
                'vat_included_in_prices' => (bool) ($vatConfig['vat_included_in_prices'] ?? false),
                'total' => $total,
                'placed_at' => now(),
                'promo_code' => $appliedPromo ? strtoupper($appliedPromo->code) : null,
                'discount_amount' => $discountAmount,
                ],
                $addressSnapshot,
                $geoFromRequest
            ));

            // Consume the promo only AFTER the order row exists, and
            // use a conditional UPDATE so two concurrent orders can
            // never push `used_count` past `usage_limit`. If the
            // conditional write returns 0 rows we roll the whole
            // transaction back and tell the customer the code is now
            // exhausted — the order never gets created in that case.
            if ($appliedPromo) {
                $affected = PromoCode::query()
                    ->where('id', $appliedPromo->id)
                    ->where('restaurant_id', $restaurant->id)
                    ->where('is_active', true)
                    ->where(function ($q) {
                        $q->whereNull('usage_limit')
                          ->orWhereColumn('used_count', '<', 'usage_limit');
                    })
                    ->increment('used_count');

                if ($affected === 0) {
                    throw new \RuntimeException('PROMO_EXHAUSTED');
                }
            }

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

            $this->updateMarketplaceRankingCounters($restaurant->id, $preparedItems);

            if ($order->delivery_type === 'delivery') {
                app(DriverAssignmentService::class)->processDueAssignmentTimeoutsForRestaurant(
                    (int) $order->restaurant_id
                );
                app(DriverAssignmentService::class)->tryAutoAssign($order);
                $order->refresh();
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
                $paymentInstructions,
                $currency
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
                'order_access_token' => $order->order_access_token,
                'payment_instructions' => $paymentInstructions,
                'payment_transaction' => $paymentTransaction ? [
                    'id' => $paymentTransaction->id,
                    'status' => $paymentTransaction->status,
                    'payment_method' => $paymentTransaction->payment_method,
                    'provider' => $paymentTransaction->provider,
                    'amount' => (float) $paymentTransaction->amount,
                    'currency' => $paymentTransaction->currency,
                    'reference' => $paymentTransaction->reference,
                    'payment_link' => $paymentTransaction->payment_link,
                ] : null,
                'order' => [
                    'id' => $order->id,
                    'order_number' => $order->order_number,
                    'order_access_token' => $order->order_access_token,
                    'restaurant_id' => $order->restaurant_id,
                    'customer_id' => $order->customer_id,
                    'user_id' => $order->user_id,
                    'delivery_address_id' => $order->delivery_address_id,
                    'restaurant_name' => $restaurant->name,
                    'delivery_type' => $order->delivery_type,
                    'payment_method' => $order->payment_method,
                    'payment_status' => $order->payment_status,
                    'status' => $order->status,
                    'table_number' => $order->table_number,
                    'notes' => $order->notes,
                    'subtotal' => (float) $order->subtotal,
                    'delivery_fee' => (float) $order->delivery_fee,
                    'vat_enabled' => (bool) ($order->vat_enabled ?? false),
                    'vat_label' => (string) ($order->vat_label ?? 'VAT'),
                    'vat_percentage' => (float) ($order->vat_percentage ?? 0),
                    'vat_amount' => (float) ($order->vat_amount ?? 0),
                    'subtotal_before_vat' => (float) ($order->subtotal_before_vat ?? max(0, (float) $order->subtotal - (float) ($order->discount_amount ?? 0))),
                    'total_before_vat' => (float) ($order->total_before_vat ?? ((float) $order->subtotal + (float) $order->delivery_fee - (float) ($order->discount_amount ?? 0))),
                    'vat_included_in_prices' => (bool) ($order->vat_included_in_prices ?? false),
                    'delivery_distance_km' => $deliveryComputation['distance_km'] ?? null,
                    'delivery_pricing_source' => $deliveryComputation['pricing_source'] ?? null,
                    'total' => (float) $order->total,
                    'currency' => $currency,
                    'promo_code' => $order->promo_code,
                    'discount_amount' => (float) ($order->discount_amount ?? 0),
                ],
                'promo' => $appliedPromo ? [
                    'code' => strtoupper($appliedPromo->code),
                    'discount' => $discountAmount,
                ] : null,
                'delivery_pricing' => [
                    'source' => $deliveryComputation['pricing_source'] ?? null,
                    'distance_km' => $deliveryComputation['distance_km'] ?? null,
                    'distance_fee' => $deliveryComputation['distance_fee'] ?? null,
                    'used_flat_fallback' => (bool) ($deliveryComputation['used_flat_fallback'] ?? false),
                ],
            ]);
        });
    }

    /**
     * Thin overload that translates the concurrency sentinel thrown
     * inside the transaction into a proper 422. Kept as a small
     * wrapper so the original `store()` logic is left untouched.
     */
    private function runStoreTransaction(\Closure $callback)
    {
        try {
            return DB::transaction($callback);
        } catch (\RuntimeException $e) {
            if ($e->getMessage() === 'PROMO_EXHAUSTED') {
                return response()->json([
                    'success' => false,
                    'message' => 'This promo code has reached its usage limit.',
                ], 422);
            }
            throw $e;
        }
    }

    public function track($orderNumber)
    {
        $order = Order::with(['restaurant.settings'])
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
        $currency = $this->resolveOrderCurrencyCode(
            $order,
            $latestPaymentTransaction,
            $order->restaurant?->settings
        );

        // Public tracking: expose only non-sensitive fields (no internal IDs, no customer PII).
        return response()->json([
            'success' => true,
            'order' => [
                'restaurant_name' => optional($order->restaurant)->name ?? 'Restaurant',
                'restaurant_slug' => optional($order->restaurant)->slug,
                'order_number' => $order->order_number,
                'tracking_token' => substr(md5($order->order_number . config('app.key')), 0, 8),
                'delivery_type' => $order->delivery_type,
                'payment_method' => $order->payment_method,
                'payment_status' => $order->payment_status,
                'status' => $order->status,
                'normalized_status' => $normalizedStatus['key'],
                'status_label' => $normalizedStatus['label'],
                'status_progress' => $normalizedStatus['progress'],
                'customer_name' => $order->customer_name,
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
                'currency' => $currency,
                'promo_code' => $order->promo_code,
                'discount_amount' => (float) ($order->discount_amount ?? 0),
                'created_at' => $order->created_at,
                'updated_at' => $order->updated_at,
                'assigned_driver_name' => $order->delivery_type === 'delivery' ? $order->assigned_driver_name : null,
                'assigned_driver_phone' => $order->delivery_type === 'delivery' ? $order->assigned_driver_phone : null,
                'payment_transaction' => $latestPaymentTransaction ? [
                    'status' => $latestPaymentTransaction->status,
                ] : null,
                'items' => $items->map(function ($item) {
                    return [
                        'item_name' => $item->item_name,
                        'quantity' => (int) $item->quantity,
                        'price' => (float) ($item->price ?? 0),
                        'unit_price' => (float) ($item->unit_price ?? $item->price ?? 0),
                        'total_price' => (float) ($item->total_price ?? (($item->price ?? 0) * ($item->quantity ?? 1))),
                        'subtotal' => (float) ($item->total_price ?? (($item->price ?? 0) * ($item->quantity ?? 1))),
                        'options' => $item->options->map(function ($option) {
                            return [
                                'option_name' => $option->option_name,
                                'name' => $option->option_name,
                                'group_name' => $option->group_name,
                                'price' => (float) ($option->price ?? 0),
                            ];
                        })->values(),
                    ];
                })->values(),
            ],
        ]);
    }

    public function lookupByPhone(Request $request)
    {
        $validated = $request->validate([
            'phone' => 'required|string|min:6|max:32',
            'order_last4' => 'required|string|size:4|regex:/^[A-Za-z0-9]{4}$/u',
        ], [
            'order_last4.required' => 'The last 4 characters of the order number are required.',
        ]);

        $rawPhone = $this->nullableTrim($validated['phone'] ?? null);
        $normalizedPhone = $this->normalizePhoneForLookup($rawPhone);
        $orderLast4 = strtoupper($validated['order_last4']);

        if (!$rawPhone || !$normalizedPhone || strlen($normalizedPhone) < 6) {
            return response()->json([
                'success' => false,
                'message' => 'Please provide a valid phone number.',
                'orders' => [],
            ], 422);
        }

        $activeStatuses = [
            'pending',
            'accepted',
            'confirmed',
            'preparing',
            'ready',
            'ready_for_delivery',
            'out_for_delivery',
        ];
        $recentFinalStatuses = ['completed', 'cancelled', 'canceled', 'delivered'];
        $recentCutoff = now()->subDay();

        $candidates = Order::query()
            ->with(['restaurant:id,name'])
            ->where(function ($query) use ($rawPhone, $normalizedPhone) {
                $query->where('customer_phone', $rawPhone)
                    ->orWhereRaw(
                        "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(customer_phone, ' ', ''), '-', ''), '(', ''), ')', ''), '+', '') = ?",
                        [$normalizedPhone]
                    );
            })
            ->where(function ($query) use ($activeStatuses, $recentFinalStatuses, $recentCutoff) {
                $query->whereIn('status', $activeStatuses)
                    ->orWhere(function ($recentQuery) use ($recentFinalStatuses, $recentCutoff) {
                        $recentQuery->whereIn('status', $recentFinalStatuses)
                            ->where('created_at', '>=', $recentCutoff);
                    });
            })
            ->latest('created_at')
            ->limit(100)
            ->get();

        $orders = $candidates
            ->filter(function (Order $order) use ($orderLast4) {
                return $this->orderNumberAlnumLastFour((string) ($order->order_number ?? '')) === $orderLast4;
            })
            ->take(5)
            ->values();

        return response()->json([
            'success' => true,
            'orders' => $orders->map(function (Order $order) {
                return [
                    'order_number' => $order->order_number,
                    'business_name' => optional($order->restaurant)->name ?? 'Business',
                    'status' => (string) ($order->status ?? 'pending'),
                    'created_at' => $order->created_at,
                ];
            })->values(),
        ]);
    }

    private function createPaymentTransactionIfNeeded(
        int $restaurantId,
        Order $order,
        string $paymentMethod,
        float $amount,
        ?array $paymentInstructions,
        string $currency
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
            'currency' => $currency,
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
            return null;
        }

        return $selectedIds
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

    private function resolveRestaurantOwnedCustomer(?Customer $customer, int $restaurantId): ?Customer
    {
        if (! $customer) {
            return null;
        }

        return (int) $customer->restaurant_id === $restaurantId
            ? $customer
            : null;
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

    private function computeOpenNow(Restaurant $restaurant): bool
    {
        $isActive = (bool) ($restaurant->is_active ?? true);

        if (!$isActive) {
            return false;
        }

        $settings = $restaurant->settings;

        if (!$settings) {
            return $isActive;
        }

        $acceptsOrders = (bool) ($settings->accepts_orders ?? true);
        if (!$acceptsOrders) {
            return false;
        }

        $useSchedule = (bool) ($settings->use_schedule ?? true);
        if (!$useSchedule) {
            return true;
        }

        $openingTime = $this->normalizeTime($settings->opening_time ?? null);
        $closingTime = $this->normalizeTime($settings->closing_time ?? null);

        if (!$openingTime || !$closingTime) {
            return true;
        }

        $now = Carbon::now();
        $today = $now->toDateString();

        $openAt = Carbon::parse($today . ' ' . $openingTime);
        $closeAt = Carbon::parse($today . ' ' . $closingTime);

        if ($closeAt->lessThanOrEqualTo($openAt)) {
            if ($now->lessThan($openAt)) {
                $openAt->subDay();
            } else {
                $closeAt->addDay();
            }
        }

        return $now->between($openAt, $closeAt);
    }

    private function normalizeTime($value): ?string
    {
        if (!$value) {
            return null;
        }

        $value = substr((string) $value, 0, 5);

        return preg_match('/^\d{2}:\d{2}$/', $value) ? $value : null;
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

    private function normalizePhoneForLookup(?string $phone): ?string
    {
        if ($phone === null) {
            return null;
        }

        $digits = preg_replace('/\D+/', '', $phone);

        if (!is_string($digits)) {
            return null;
        }

        $digits = trim($digits);

        return $digits === '' ? null : $digits;
    }

    /**
     * Last 4 alphanumeric characters of an order number (for lookup verification).
     */
    private function orderNumberAlnumLastFour(string $orderNumber): string
    {
        $alnum = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $orderNumber) ?? '');

        return strlen($alnum) >= 4
            ? substr($alnum, -4)
            : $alnum;
    }

    private function resolveDeliveryFeeComputation(
        array $validated,
        Restaurant $restaurant,
        $settings,
        array $addressSnapshot = []
    ): array {
        $deliveryType = strtolower(trim((string) ($validated['delivery_type'] ?? '')));
        if ($deliveryType !== 'delivery') {
            return [
                'delivery_fee' => 0.0,
                'distance_km' => null,
                'distance_fee' => null,
                'pricing_source' => null,
                'used_flat_fallback' => false,
            ];
        }

        $pricing = $this->resolveDeliveryPricingSource($settings);
        $flatFee = round(max(0.0, (float) ($pricing['flat_fee'] ?? 0.0)), 2);
        $pricePerKm = max(0.0, (float) ($pricing['price_per_km'] ?? 1.0));
        $minimumFee = max(0.0, (float) ($pricing['minimum_fee'] ?? 0.0));
        $maxDistanceKm = $pricing['max_distance_km'];
        $maxDistanceKm = is_numeric($maxDistanceKm) && (float) $maxDistanceKm > 0
            ? (float) $maxDistanceKm
            : null;

        [$customerLat, $customerLng] = $this->resolveCustomerDeliveryCoordinates($validated, $addressSnapshot);
        [$restaurantLat, $restaurantLng] = $this->resolveRestaurantDeliveryCoordinates($restaurant, $settings);

        $distanceKm = HaversineKm::distanceKm($customerLat, $customerLng, $restaurantLat, $restaurantLng);

        if ($distanceKm !== null) {
            if ($maxDistanceKm !== null && $distanceKm > $maxDistanceKm) {
                return [
                    'blocked' => true,
                    'message' => 'Delivery is not available for this location.',
                ];
            }

            $distanceFee = max($distanceKm * $pricePerKm, $minimumFee);
            $roundedDistanceFee = round($distanceFee, 2);

            return [
                'delivery_fee' => $roundedDistanceFee,
                'distance_km' => round($distanceKm, 2),
                'distance_fee' => $roundedDistanceFee,
                'pricing_source' => $pricing['source'],
                'used_flat_fallback' => false,
                'customer_lat' => $customerLat,
                'customer_lng' => $customerLng,
            ];
        }

        return [
            'delivery_fee' => $flatFee,
            'distance_km' => null,
            'distance_fee' => null,
            'pricing_source' => $pricing['source'],
            'used_flat_fallback' => true,
            'customer_lat' => $customerLat,
            'customer_lng' => $customerLng,
        ];
    }

    private function resolveDeliveryPricingSource($settings): array
    {
        $platformSettings = PlatformSetting::query()->first();
        $mode = strtolower(trim((string) ($platformSettings?->platform_delivery_pricing_mode ?? 'both')));

        if ($mode === 'platform_only') {
            return [
                'source' => 'platform',
                'flat_fee' => (float) ($platformSettings?->platform_flat_delivery_fee ?? 0),
                'price_per_km' => (float) ($platformSettings?->platform_delivery_price_per_km ?? 1),
                'minimum_fee' => (float) ($platformSettings?->platform_minimum_delivery_fee ?? 0),
                'max_distance_km' => $platformSettings?->platform_max_delivery_distance_km,
            ];
        }

        return [
            'source' => 'restaurant',
            'flat_fee' => (float) ($settings->delivery_fee ?? 0),
            'price_per_km' => (float) ($settings->delivery_price_per_km ?? 1),
            'minimum_fee' => (float) ($settings->minimum_delivery_fee ?? 0),
            'max_distance_km' => $settings->max_delivery_distance_km,
        ];
    }

    /**
     * @return array{0: ?float, 1: ?float}
     */
    private function resolveCustomerDeliveryCoordinates(array $validated, array $addressSnapshot = []): array
    {
        $addressLat = $this->safeFloat($addressSnapshot['delivery_lat'] ?? null);
        $addressLng = $this->safeFloat($addressSnapshot['delivery_lng'] ?? null);
        if ($this->isValidLatLng($addressLat, $addressLng)) {
            return [$addressLat, $addressLng];
        }

        $lat = $this->firstValidFloat([
            $validated['delivery_lat'] ?? null,
            $validated['delivery_latitude'] ?? null,
            $validated['customer_latitude'] ?? null,
            $validated['customer_lat'] ?? null,
        ]);
        $lng = $this->firstValidFloat([
            $validated['delivery_lng'] ?? null,
            $validated['delivery_longitude'] ?? null,
            $validated['customer_longitude'] ?? null,
            $validated['customer_lng'] ?? null,
        ]);

        if (! $this->isValidLatLng($lat, $lng)) {
            return [null, null];
        }

        return [$lat, $lng];
    }

    /**
     * @return array{0: ?float, 1: ?float}
     */
    private function resolveRestaurantDeliveryCoordinates(Restaurant $restaurant, $settings = null): array
    {
        $candidatePairs = [
            [$restaurant->store_lat ?? null, $restaurant->store_lng ?? null],
            [$restaurant->lat ?? null, $restaurant->lng ?? null],
            [$restaurant->latitude ?? null, $restaurant->longitude ?? null],
            [$settings?->store_lat ?? null, $settings?->store_lng ?? null],
        ];

        foreach ($candidatePairs as [$rawLat, $rawLng]) {
            $lat = $this->safeFloat($rawLat);
            $lng = $this->safeFloat($rawLng);
            if ($this->isValidLatLng($lat, $lng)) {
                return [$lat, $lng];
            }
        }

        $fromLink = $this->extractCoordinatesFromGoogleMapsLink(
            (string) ($restaurant->google_maps_link ?? $settings?->google_maps_link ?? '')
        );

        if ($fromLink !== null) {
            return $fromLink;
        }

        return [null, null];
    }

    /**
     * @return array{0: float, 1: float}|null
     */
    private function extractCoordinatesFromGoogleMapsLink(string $url): ?array
    {
        $value = trim($url);
        if ($value === '') {
            return null;
        }

        if (preg_match('/@(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)(?:,|$|\/)/', $value, $match)) {
            $lat = $this->safeFloat($match[1] ?? null);
            $lng = $this->safeFloat($match[2] ?? null);
            if ($this->isValidLatLng($lat, $lng)) {
                return [$lat, $lng];
            }
        }

        if (preg_match('/[?&]q=(-?\d{1,3}(?:\.\d+)?)(?:%2C|,)(-?\d{1,3}(?:\.\d+)?)/i', $value, $match)) {
            $lat = $this->safeFloat($match[1] ?? null);
            $lng = $this->safeFloat($match[2] ?? null);
            if ($this->isValidLatLng($lat, $lng)) {
                return [$lat, $lng];
            }
        }

        if (preg_match('/[?&]ll=(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/i', $value, $match)) {
            $lat = $this->safeFloat($match[1] ?? null);
            $lng = $this->safeFloat($match[2] ?? null);
            if ($this->isValidLatLng($lat, $lng)) {
                return [$lat, $lng];
            }
        }

        return null;
    }

    private function safeFloat(mixed $value): ?float
    {
        if ($value === null || $value === '') {
            return null;
        }

        if (! is_numeric($value)) {
            return null;
        }

        $numeric = (float) $value;

        return is_finite($numeric) ? $numeric : null;
    }

    private function firstValidFloat(array $values): ?float
    {
        foreach ($values as $value) {
            $numeric = $this->safeFloat($value);
            if ($numeric !== null) {
                return $numeric;
            }
        }

        return null;
    }

    private function isValidLatLng(?float $lat, ?float $lng): bool
    {
        if ($lat === null || $lng === null) {
            return false;
        }

        return $lat >= -90.0 && $lat <= 90.0 && $lng >= -180.0 && $lng <= 180.0;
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
            'ready_for_delivery' => [
                'key' => 'ready_for_delivery',
                'label' => 'Ready for delivery',
                'progress' => 72,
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
            'completed' => [
                'key' => 'completed',
                'label' => 'Completed',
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

    private function updateMarketplaceRankingCounters(int $restaurantId, array $preparedItems): void
    {
        if (
            ! Schema::hasColumn('items', 'orders_count') ||
            ! Schema::hasColumn('items', 'last_ordered_at')
        ) {
            return;
        }

        $increments = [];

        foreach ($preparedItems as $preparedItem) {
            $itemId = (int) ($preparedItem['item_id'] ?? 0);
            $quantity = max(1, (int) ($preparedItem['quantity'] ?? 1));

            if ($itemId <= 0) {
                continue;
            }

            $increments[$itemId] = ($increments[$itemId] ?? 0) + $quantity;
        }

        if ($increments === []) {
            return;
        }

        $now = now();

        foreach ($increments as $itemId => $quantity) {
            Item::query()
                ->where('restaurant_id', $restaurantId)
                ->where('id', $itemId)
                ->update([
                    'orders_count' => DB::raw('orders_count + ' . (int) $quantity),
                    'last_ordered_at' => $now,
                ]);
        }
    }
}
