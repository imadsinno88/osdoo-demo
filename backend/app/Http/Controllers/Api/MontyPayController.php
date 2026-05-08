<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Models\Setting;
use App\Support\ResolvesCurrency;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class MontyPayController extends Controller
{
    use ResolvesCurrency;

    public function createSession(Request $request)
    {
        $request->validate([
            'order_id' => 'required|exists:orders,id',
        ]);

        $order = Order::with('restaurant')->findOrFail($request->order_id);

        $settings = Setting::where('restaurant_id', $order->restaurant_id)->first();

        if (!$settings || !$settings->montypay_enabled || !$settings->monty_pay) {
            return response()->json([
                'message' => 'MontyPay is not enabled for this restaurant.',
            ], 422);
        }

        if (
            empty($settings->montypay_merchant_id) ||
            empty($settings->montypay_api_key) ||
            empty($settings->montypay_webhook_secret)
        ) {
            return response()->json([
                'message' => 'MontyPay Public Key / Secret Key / Checkout Host are missing.',
            ], 422);
        }

        $publicKey = $settings->montypay_merchant_id;
        $secretKey = $settings->montypay_api_key;
        $checkoutHost = rtrim($settings->montypay_webhook_secret, '/');
        $currency = $this->resolveOrderCurrencyCode($order, null, $settings);

        $customerEmail = $this->resolveCustomerEmail($order);

        if (!$customerEmail) {
            return response()->json([
                'message' => 'Customer email is required for MontyPay checkout.',
            ], 422);
        }

        $payload = [
            // هذه الحقول متوافقة مع ما هو ظاهر في تعليمات Postman العامة:
            // merchant_key / public key + amount/currency/email...
            'merchant_key' => $publicKey,
            'amount' => number_format((float) $order->total, 2, '.', ''),
            'currency' => $currency,
            'email' => $customerEmail,
            'order_id' => (string) $order->order_number,
            'description' => 'Order #' . $order->order_number,
        ];

        /**
         * IMPORTANT:
         * session_hash في Hosted Checkout mode يأتي من pre-request script / environment
         * بحسب تعليمات MontyPay/Postman العامة.
         * بما أن الصيغة الدقيقة غير ظاهرة بالكامل في المقاطع العامة، نضعها الآن كطبقة
         * قابلة للتبديل عندما تضع القيم الفعلية من Account Manager / exported Postman env.
         */
        $payload['session_hash'] = $this->buildHostedSessionHash(
            secretKey: $secretKey,
            payload: $payload
        );

        try {
            $response = Http::post($checkoutHost, $payload);

            if (!$response->successful()) {
                return response()->json([
                    'message' => 'MontyPay checkout error',
                    'error' => $response->body(),
                ], 500);
            }

            $data = $response->json();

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
                    'reference' => $data['trans_id'] ?? null,
                    'payment_link' => $data['redirect URL'] ?? $data['redirect_url'] ?? null,
                    'meta' => [
                        'montypay_auth_response' => $data,
                    ],
                ]);
            } else {
                $meta = $transaction->meta ?? [];
                $meta['montypay_auth_response'] = $data;

                $transaction->update([
                    'provider' => 'montypay',
                    'reference' => $data['trans_id'] ?? $transaction->reference,
                    'payment_link' => $data['redirect URL'] ?? $data['redirect_url'] ?? $transaction->payment_link,
                    'meta' => $meta,
                ]);
            }

            return response()->json([
                'success' => true,
                'payment_url' => $data['redirect URL'] ?? $data['redirect_url'] ?? null,
                'trans_id' => $data['trans_id'] ?? null,
                'result' => $data['result'] ?? null,
                'status' => $data['status'] ?? null,
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'message' => 'MontyPay session failed',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    public function webhook(Request $request)
    {
        $payload = $request->all();

        $orderNumber = (string) ($payload['order_id'] ?? '');
        $transId = (string) ($payload['trans_id'] ?? '');
        $gatewayResult = strtoupper((string) ($payload['result'] ?? ''));
        $gatewayStatus = strtoupper((string) ($payload['status'] ?? ''));

        Log::info('MontyPay webhook received', [
            'order_number' => $orderNumber !== '' ? $orderNumber : null,
            'reference' => $transId !== '' ? $transId : null,
            'gateway_result' => $gatewayResult !== '' ? $gatewayResult : null,
            'gateway_status' => $gatewayStatus !== '' ? $gatewayStatus : null,
            'payment_method' => 'card',
            'provider' => 'montypay',
        ]);

        if ($orderNumber === '' || $transId === '') {
            return response('OK', 200);
        }

        $order = Order::where('order_number', $orderNumber)->first();

        if (!$order) {
            return response('OK', 200);
        }

        $settings = Setting::where('restaurant_id', $order->restaurant_id)->first();

        if (!$settings || empty($settings->montypay_merchant_id) || empty($settings->montypay_api_key)) {
            return response('OK', 200);
        }

        $gatewayStatus = $this->fetchGatewayTransactionStatus(
            publicKey: $settings->montypay_merchant_id,
            secretKey: $settings->montypay_api_key,
            transId: $transId,
            checkoutHost: rtrim((string) $settings->montypay_webhook_secret, '/')
        );
        $currency = $this->resolveOrderCurrencyCode($order, null, $settings);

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
                'reference' => $transId,
                'meta' => [],
            ]);
        }

        $gatewayResult = strtoupper((string) ($gatewayStatus['result'] ?? ''));
        $gatewayState = strtoupper((string) ($gatewayStatus['status'] ?? ''));

        $transactionStatus = $this->mapGatewayStatusToTransactionStatus($gatewayResult, $gatewayState);
        $orderPaymentStatus = $this->mapGatewayStatusToOrderPaymentStatus($gatewayResult, $gatewayState);

        $meta = $transaction->meta ?? [];
        $meta['montypay_callback_payload'] = $payload;
        $meta['montypay_status_check'] = $gatewayStatus;

        $transaction->update([
            'provider' => 'montypay',
            'currency' => $currency,
            'reference' => $transId ?: $transaction->reference,
            'status' => $transactionStatus,
            'verified_at' => $transactionStatus === 'verified' ? now() : $transaction->verified_at,
            'meta' => $meta,
        ]);

        $order->update([
            'payment_status' => $orderPaymentStatus,
            'status' => $transactionStatus === 'verified' && $order->status === 'pending'
                ? 'confirmed'
                : $order->status,
        ]);

        return response('OK', 200);
    }

    private function fetchGatewayTransactionStatus(
        string $publicKey,
        string $secretKey,
        string $transId,
        string $checkoutHost
    ): array {
        $payload = [
            'action' => 'GET_TRANS_STATUS',
            'client_key' => $publicKey,
            'trans_id' => $transId,

            // placeholder until exact appendix formula from your merchant env/script is inserted
            'hash' => md5($secretKey . $transId),
        ];

        try {
            $response = Http::asForm()->post($checkoutHost, $payload);

            if (!$response->successful()) {
                return [
                    'result' => 'ERROR',
                    'status' => 'ERROR',
                    'raw_error' => $response->body(),
                ];
            }

            return $response->json() ?? [
                'result' => 'ERROR',
                'status' => 'ERROR',
            ];
        } catch (\Throwable $e) {
            return [
                'result' => 'ERROR',
                'status' => 'ERROR',
                'exception' => $e->getMessage(),
            ];
        }
    }

    private function mapGatewayStatusToTransactionStatus(string $result, string $status): string
    {
        if ($result === 'SUCCESS' && $status === 'SETTLED') {
            return 'verified';
        }

        if ($result === 'DECLINED' || $status === 'DECLINED') {
            return 'rejected';
        }

        if (in_array($status, ['CHARGEBACK', 'REVERSAL', 'REFUND'], true)) {
            return 'rejected';
        }

        return 'pending';
    }

    private function mapGatewayStatusToOrderPaymentStatus(string $result, string $status): string
    {
        if ($result === 'SUCCESS' && $status === 'SETTLED') {
            return 'paid';
        }

        if ($result === 'DECLINED' || $status === 'DECLINED') {
            return 'failed';
        }

        if (in_array($status, ['CHARGEBACK', 'REVERSAL', 'REFUND'], true)) {
            return 'failed';
        }

        return 'pending';
    }

    private function resolveCustomerEmail(Order $order): ?string
    {
        $email = data_get($order, 'customer.email');

        if ($email && filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return $email;
        }

        return 'customer@example.com';
    }

    private function buildHostedSessionHash(string $secretKey, array $payload): string
    {
        // Important:
        // The public Postman doc confirms session_hash is generated in Pre-request Script,
        // but the exact formula is not visible in the public excerpt.
        // Replace this with the exact script formula from your MontyPay account manager / exported Postman environment.
        return hash('sha256', $secretKey . '|' . ($payload['merchant_key'] ?? '') . '|' . ($payload['order_id'] ?? '') . '|' . ($payload['amount'] ?? ''));
    }
}
