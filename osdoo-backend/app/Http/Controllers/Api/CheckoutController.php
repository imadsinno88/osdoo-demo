<?php

namespace App\Http\Controllers\Api;

use App\Events\OrderUpdated;
use App\Events\PublicOrderTrackingUpdated;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\PaymentMethod;
use App\Models\PaymentTransaction;
use App\Models\Setting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class CheckoutController extends Controller
{
    public function createSession(Request $request)
    {
        $request->validate([
            'order_id' => ['required', 'exists:orders,id'],
            'order_number' => ['nullable', 'string'],
        ]);

        $order = Order::findOrFail($request->order_id);
        $isPublicSessionRequest = str_contains($request->path(), 'public/checkout/session');

        if (
            $isPublicSessionRequest &&
            trim((string) $request->order_number) !== (string) $order->order_number
        ) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid checkout session request.',
            ], 422);
        }

        if ((string) $order->payment_method !== 'card') {
            return response()->json([
                'success' => false,
                'message' => 'This order is not a card payment order.',
            ], 422);
        }

        $settings = Setting::where('restaurant_id', $order->restaurant_id)->first();

        if (!$settings) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant payment settings were not found.',
            ], 422);
        }

        $isCardMethodVisible = (bool) ($settings->monty_pay ?? false);
        $isMontyEnabled = (bool) ($settings->montypay_enabled ?? false);

        if (!$isCardMethodVisible || !$isMontyEnabled) {
            return response()->json([
                'success' => false,
                'message' => 'MontyPay is not enabled for this restaurant.',
            ], 422);
        }

        // Current locked contract:
        // montypay_webhook_secret => Checkout/Base URL
        // montypay_merchant_id    => Merchant Key
        // montypay_api_key        => Password
        $rawCheckoutUrl = trim((string) ($settings->montypay_webhook_secret ?? ''));
        $merchantKey = trim((string) ($settings->montypay_merchant_id ?? ''));
        $password = trim((string) ($settings->montypay_api_key ?? ''));

        if ($rawCheckoutUrl === '' || $merchantKey === '' || $password === '') {
            return response()->json([
                'success' => false,
                'message' => 'MontyPay Checkout URL / Merchant Key / Password are missing.',
            ], 422);
        }

        $sessionEndpoint = $this->normalizeSessionEndpoint($rawCheckoutUrl);

        $orderNumber = (string) ($order->order_number ?: ('order-' . $order->id));
        $amount = number_format((float) ($order->total ?? 0), 2, '.', '');
        $currency = 'USD';
        $description = 'Order #' . $orderNumber;

        $hash = $this->generateAuthenticationHash(
            orderNumber: $orderNumber,
            amount: $amount,
            currency: $currency,
            description: $description,
            password: $password
        );

        $frontendUrl = rtrim((string) config('app.frontend_url', config('app.url')), '/');
        $backendUrl = rtrim((string) config('app.url'), '/');

        $returnQuery = http_build_query([
            'order_number' => $orderNumber,
            'order_id' => $orderNumber,
        ]);

        $successUrl = $frontendUrl . '/payment-success?' . $returnQuery;
        $cancelUrl = $frontendUrl . '/payment-cancel?' . $returnQuery;
        $expiryUrl = $frontendUrl . '/payment-expiry?' . $returnQuery;
        $errorUrl = $frontendUrl . '/payment-error?' . $returnQuery;

        $payload = [
            'merchant_key' => $merchantKey,
            'operation' => 'purchase',
            'methods' => ['card'],
            'session_expiry' => 60,
            'success_url' => $successUrl,
            'cancel_url' => $cancelUrl,
            'expiry_url' => $expiryUrl,
            'error_url' => $errorUrl,
            'url_target' => '_top',
            'order' => [
                'number' => $orderNumber,
                'amount' => $amount,
                'currency' => $currency,
                'description' => $description,
            ],
            'customer' => [
                'name' => (string) ($order->customer_name ?: 'Guest'),
                'email' => $this->resolveCustomerEmail($order),
            ],
            'billing_address' => [
                'country' => 'LB',
                'state' => 'Beirut',
                'city' => 'Beirut',
                'address' => (string) ($order->customer_address ?: 'Beirut'),
                'zip' => '0000',
                'phone' => (string) ($order->customer_phone ?: ''),
            ],
            'custom_data' => [
                'osdoo_order_id' => (string) $order->id,
                'restaurant_id' => (string) $order->restaurant_id,
            ],
            'notification_url' => $backendUrl . '/api/checkout/callback',
            'hash' => $hash,
        ];

        try {
            $response = Http::withHeaders([
                'Content-Type' => 'application/json',
                'Accept' => 'application/json',
            ])->post($sessionEndpoint, $payload);

            if (!$response->successful()) {
                Log::warning('Checkout session creation HTTP failure', [
                    'order_id' => $order->id,
                    'status' => $response->status(),
                    'response' => $response->body(),
                ]);

                return response()->json([
                    'success' => false,
                    'message' => 'Failed to create checkout session.',
                    'error' => $response->body(),
                ], 500);
            }

            $data = $response->json();
            $paymentId = $data['payment_id'] ?? null;
            $redirectUrl = $data['redirect_url'] ?? null;

            if (!$redirectUrl) {
                return response()->json([
                    'success' => false,
                    'message' => 'Checkout session created without redirect URL.',
                    'gateway_response' => $data,
                ], 500);
            }

            $transaction = PaymentTransaction::where('order_id', $order->id)->latest()->first();

            if (!$transaction) {
                $transaction = PaymentTransaction::create([
                    'restaurant_id' => $order->restaurant_id,
                    'order_id' => $order->id,
                    'payment_method' => 'card',
                    'provider' => 'montypay',
                    'status' => 'pending',
                    'amount' => $order->total ?? 0,
                    'currency' => $currency,
                    'reference' => $paymentId,
                    'payment_link' => $redirectUrl,
                    'meta' => [
                        'session_endpoint' => $sessionEndpoint,
                        'session_response' => $data,
                        'callback_history' => [],
                        'status_history' => [],
                        'duplicate_callback_count' => 0,
                    ],
                ]);
            } else {
                $meta = is_array($transaction->meta) ? $transaction->meta : [];
                $meta['session_endpoint'] = $sessionEndpoint;
                $meta['session_response'] = $data;
                $meta['callback_history'] = $meta['callback_history'] ?? [];
                $meta['status_history'] = $meta['status_history'] ?? [];
                $meta['duplicate_callback_count'] = $meta['duplicate_callback_count'] ?? 0;

                $transaction->update([
                    'payment_method' => 'card',
                    'provider' => 'montypay',
                    'status' => $this->normalizeTransactionStatus($transaction->status),
                    'reference' => $paymentId ?: $transaction->reference,
                    'payment_link' => $redirectUrl ?: $transaction->payment_link,
                    'meta' => $meta,
                ]);
            }

            if (in_array((string) $order->payment_status, ['unpaid', 'failed', ''], true)) {
                $order->update([
                    'payment_status' => 'pending',
                ]);
            }

            return response()->json([
                'success' => true,
                'payment_id' => $paymentId,
                'redirect_url' => $redirectUrl,
            ]);
        } catch (\Throwable $e) {
            Log::error('Checkout session creation failed', [
                'order_id' => $order->id,
                'message' => $e->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Payment session failed.',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    public function callback(Request $request)
    {
        $payload = $request->all();

        Log::info('Checkout callback received', $payload);

        $paymentId = (string) ($payload['id'] ?? '');
        $orderNumber = (string) ($payload['order_number'] ?? '');
        $callbackHash = (string) ($payload['hash'] ?? '');

        if ($orderNumber === '') {
            return response('OK', 200);
        }

        $order = Order::where('order_number', $orderNumber)->first();

        if (!$order) {
            return response('OK', 200);
        }

        $settings = Setting::where('restaurant_id', $order->restaurant_id)->first();

        if (!$settings) {
            return response('OK', 200);
        }

        $password = trim((string) ($settings->montypay_api_key ?? ''));
        $merchantKey = trim((string) ($settings->montypay_merchant_id ?? ''));
        $rawCheckoutUrl = trim((string) ($settings->montypay_webhook_secret ?? ''));

        if ($merchantKey === '' || $password === '' || $rawCheckoutUrl === '') {
            return response('OK', 200);
        }

        if (!$this->isValidCallbackHash($payload, $password, $callbackHash)) {
            Log::warning('Checkout callback hash validation failed', [
                'order_number' => $orderNumber,
                'payment_id' => $paymentId,
            ]);

            return response('OK', 200);
        }

        $transaction = PaymentTransaction::where('order_id', $order->id)->latest()->first();

        if (!$transaction) {
            $transaction = PaymentTransaction::create([
                'restaurant_id' => $order->restaurant_id,
                'order_id' => $order->id,
                'payment_method' => 'card',
                'provider' => 'montypay',
                'status' => 'pending',
                'amount' => $order->total ?? 0,
                'currency' => 'USD',
                'reference' => $paymentId,
                'meta' => [
                    'callback_history' => [],
                    'status_history' => [],
                    'duplicate_callback_count' => 0,
                ],
            ]);
        }

        $meta = is_array($transaction->meta) ? $transaction->meta : [];
        $meta['callback_history'] = $meta['callback_history'] ?? [];
        $meta['status_history'] = $meta['status_history'] ?? [];
        $meta['duplicate_callback_count'] = $meta['duplicate_callback_count'] ?? 0;
        $meta['last_callback_received_at'] = now()->toDateTimeString();
        $meta['callback_payload'] = $payload;

        $fingerprint = $this->buildCallbackFingerprint($payload);

        if (in_array($fingerprint, $meta['callback_history'], true)) {
            $meta['duplicate_callback_count'] = (int) $meta['duplicate_callback_count'] + 1;
            $transaction->update([
                'meta' => $meta,
            ]);

            return response('OK', 200);
        }

        $meta['callback_history'][] = $fingerprint;

        $callbackStatus = strtolower((string) ($payload['status'] ?? ''));
        $callbackOrderStatus = strtolower((string) ($payload['order_status'] ?? ''));
        $type = strtolower((string) ($payload['type'] ?? ''));

        $normalizedPaymentStatus = $this->mapGatewayStatusToOrderPaymentStatus(
            $callbackStatus,
            $callbackOrderStatus
        );

        $normalizedTransactionStatus = $this->mapGatewayStatusToTransactionStatus(
            $callbackStatus,
            $callbackOrderStatus,
            $type
        );

        $meta['status_history'][] = [
            'payment_id' => $paymentId,
            'type' => $type,
            'gateway_status' => $callbackStatus,
            'gateway_order_status' => $callbackOrderStatus,
            'mapped_payment_status' => $normalizedPaymentStatus,
            'mapped_transaction_status' => $normalizedTransactionStatus,
            'received_at' => now()->toDateTimeString(),
        ];

        $transaction->update([
            'reference' => $paymentId ?: $transaction->reference,
            'status' => $normalizedTransactionStatus,
            'meta' => $meta,
            'verified_at' => $normalizedPaymentStatus === 'paid' ? now() : $transaction->verified_at,
        ]);

        if ($normalizedPaymentStatus !== $order->payment_status) {
            $order->update([
                'payment_status' => $normalizedPaymentStatus,
            ]);
        }

        $order->refresh();
        event(new OrderUpdated($order));
        event(new PublicOrderTrackingUpdated($order));

        return response('OK', 200);
    }

    public function returnStatus(Request $request)
    {
        $request->validate([
            'order_number' => ['nullable', 'string'],
            'order_id' => ['nullable', 'string'],
        ]);

        $orderNumber = trim((string) ($request->order_number ?: $request->order_id));

        if ($orderNumber === '') {
            return response()->json([
                'success' => false,
                'message' => 'Order number is required.',
            ], 422);
        }

        $order = Order::with([
            'restaurant',
            'customer',
            'items.options',
        ])->where('order_number', $orderNumber)->first();

        if (!$order) {
            return response()->json([
                'success' => false,
                'message' => 'Order not found.',
            ], 404);
        }

        $transaction = PaymentTransaction::where('order_id', $order->id)->latest()->first();
        $settings = Setting::where('restaurant_id', $order->restaurant_id)->first();

        $normalizedTransactionStatus = $this->normalizePublicTransactionStatus($transaction?->status);
        $normalizedOrderStatus = $this->normalizeTrackingStatus($order->status);
        $paymentInstructions = $this->resolvePublicPaymentInstructions(
            (int) $order->restaurant_id,
            (string) $order->payment_method,
            $settings
        );

        $transactionMeta = is_array($transaction?->meta) ? $transaction->meta : [];

        return response()->json([
            'success' => true,

            // backward-compatible existing top-level fields
            'order_number' => $order->order_number,
            'payment_status' => $order->payment_status,
            'transaction_status' => $transaction?->status,
            'payment_reference' => $transaction?->reference,
            'payment_instructions' => $paymentInstructions,

            // expanded contract for payment success / redirect recovery
            'order' => [
                'id' => $order->id,
                'restaurant_id' => $order->restaurant_id,
                'customer_id' => $order->customer_id,
                'order_number' => $order->order_number,
                'delivery_type' => $order->delivery_type,
                'payment_method' => $order->payment_method,
                'payment_status' => $order->payment_status,
                'status' => $order->status,
                'normalized_status' => $normalizedOrderStatus['key'],
                'status_label' => $normalizedOrderStatus['label'],
                'status_progress' => $normalizedOrderStatus['progress'],
                'customer_name' => $order->customer_name,
                'customer_phone' => $order->customer_phone,
                'customer_address' => $order->customer_address,
                'table_number' => $order->table_number,
                'notes' => $order->notes,
                'subtotal' => (float) ($order->subtotal ?? 0),
                'delivery_fee' => (float) ($order->delivery_fee ?? 0),
                'total' => (float) ($order->total ?? 0),
                'created_at' => $order->created_at,
                'updated_at' => $order->updated_at,
                'items' => $order->items->map(function ($item) {
                    return [
                        'id' => $item->id,
                        'item_name' => $item->item_name,
                        'quantity' => (int) $item->quantity,
                        'price' => (float) ($item->price ?? 0),
                        'unit_price' => (float) ($item->unit_price ?? $item->price ?? 0),
                        'total_price' => (float) ($item->total_price ?? (($item->price ?? 0) * ($item->quantity ?? 1))),
                        'subtotal' => (float) ($item->subtotal ?? ($item->total_price ?? (($item->price ?? 0) * ($item->quantity ?? 1)))),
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

            'customer' => $order->customer ? [
                'id' => $order->customer->id,
                'name' => $order->customer->name,
                'phone' => $order->customer->phone,
                'address' => $order->customer->address,
                'email' => $order->customer->email,
            ] : [
                'id' => null,
                'name' => $order->customer_name,
                'phone' => $order->customer_phone,
                'address' => $order->customer_address,
                'email' => null,
            ],

            'restaurant' => [
                'id' => $order->restaurant?->id,
                'name' => $order->restaurant?->name,
                'slug' => $order->restaurant?->slug,
                'phone' => $order->restaurant?->phone,
                'whatsapp' => $settings?->whatsapp ?: ($order->restaurant?->phone ?? null),
            ],

            'payment' => [
                'transaction_id' => $transaction?->id,
                'status' => $normalizedTransactionStatus,
                'raw_status' => $transaction?->status,
                'method' => $transaction?->payment_method,
                'provider' => $transaction?->provider,
                'amount' => $transaction ? (float) ($transaction->amount ?? 0) : null,
                'currency' => $transaction?->currency ?: 'USD',
                'reference' => $transaction?->reference,
                'payment_link' => $transaction?->payment_link,
                'instructions' => $paymentInstructions,
                'proof_image' => $transaction?->proof_image,
                'proof_note' => $transaction?->proof_note,
                'verified_at' => $transaction?->verified_at,
            ],

            'diagnostics' => [
                'duplicate_callback_count' => (int) ($transactionMeta['duplicate_callback_count'] ?? 0),
                'last_callback_received_at' => $transactionMeta['last_callback_received_at'] ?? null,
                'status_history' => $transactionMeta['status_history'] ?? [],
                'callback_history_count' => count($transactionMeta['callback_history'] ?? []),
            ],
        ]);
    }

    private function normalizeSessionEndpoint(string $rawCheckoutUrl): string
    {
        $trimmed = rtrim($rawCheckoutUrl, '/');

        if (preg_match('#/api/v1/session$#i', $trimmed)) {
            return $trimmed;
        }

        return $trimmed . '/api/v1/session';
    }

    private function resolveCustomerEmail(Order $order): string
    {
        $value = trim((string) ($order->customer?->email ?? ''));

        if ($value !== '' && filter_var($value, FILTER_VALIDATE_EMAIL)) {
            return $value;
        }

        return 'success@gmail.com';
    }

    private function generateAuthenticationHash(
        string $orderNumber,
        string $amount,
        string $currency,
        string $description,
        string $password
    ): string {
        $toMd5 = strtoupper($orderNumber . $amount . $currency . $description . $password);
        return sha1(md5($toMd5));
    }

    private function isValidCallbackHash(array $payload, string $password, string $callbackHash): bool
    {
        if ($callbackHash === '') {
            return false;
        }

        $paymentId = (string) ($payload['id'] ?? '');
        $orderNumber = (string) ($payload['order_number'] ?? '');
        $amount = (string) ($payload['order_amount'] ?? '');
        $currency = (string) ($payload['order_currency'] ?? '');
        $description = (string) ($payload['order_description'] ?? '');

        $toMd5 = strtoupper($paymentId . $orderNumber . $amount . $currency . $description . $password);
        $expected = sha1(md5($toMd5));

        return hash_equals($expected, $callbackHash);
    }

    private function buildCallbackFingerprint(array $payload): string
    {
        return sha1(json_encode([
            'id' => $payload['id'] ?? null,
            'order_number' => $payload['order_number'] ?? null,
            'type' => $payload['type'] ?? null,
            'status' => $payload['status'] ?? null,
            'order_status' => $payload['order_status'] ?? null,
            'date' => $payload['date'] ?? null,
        ]));
    }

    private function mapGatewayStatusToOrderPaymentStatus(string $status, string $orderStatus): string
    {
        if ($status === 'success' && $orderStatus === 'settled') {
            return 'paid';
        }

        if ($status === 'fail' || $orderStatus === 'decline') {
            return 'failed';
        }

        return 'pending';
    }

    private function mapGatewayStatusToTransactionStatus(string $status, string $orderStatus, string $type): string
    {
        if ($status === 'success' && $orderStatus === 'settled') {
            return 'paid';
        }

        if ($status === 'fail' || $orderStatus === 'decline') {
            return 'failed';
        }

        if (in_array($type, ['redirect', '3ds'], true)) {
            return 'pending';
        }

        return 'pending';
    }

    private function normalizeTransactionStatus(?string $status): string
    {
        $value = strtolower(trim((string) $status));

        if (in_array($value, ['paid', 'failed', 'pending'], true)) {
            return $value;
        }

        return 'pending';
    }

    private function normalizePublicTransactionStatus(?string $status): string
    {
        $value = strtolower(trim((string) $status));

        return match ($value) {
            'paid', 'verified', 'success', 'approved', 'captured' => 'verified',
            'failed', 'rejected', 'declined', 'error', 'cancelled', 'canceled', 'void', 'voided' => 'rejected',
            'refund', 'refunded' => 'refunded',
            'pending', 'processing', '' => 'pending',
            default => $value === '' ? 'pending' : $value,
        };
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
