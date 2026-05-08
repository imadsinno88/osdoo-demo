<?php

namespace App\Http\Controllers\Api;

use App\Events\OrderUpdated;
use App\Events\PublicOrderTrackingUpdated;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Models\Restaurant;
use App\Models\Setting;
use App\Support\PublicMediaStorage;
use App\Support\ResolvesCurrency;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Response;
use Illuminate\Support\Facades\Schema;

class PaymentTransactionController extends Controller
{
    use ResolvesCurrency;

    public function index(Request $request)
    {
        $restaurantId = $this->resolveRestaurantIdOrFail($request->user());

        $transactions = PaymentTransaction::query()
            ->with(['order'])
            ->where('restaurant_id', $restaurantId)
            ->latest()
            ->get();

        $normalized = $transactions->map(function ($transaction) {
            return $this->transformTransaction($transaction);
        })->values();

        $summary = [
            'currency' => $this->resolveRestaurantCurrencyCode($restaurantId),
            'total' => $normalized->count(),
            'verified' => $normalized->where('status', 'verified')->count(),
            'pending' => $normalized->where('status', 'pending')->count(),
            'rejected' => $normalized->where('status', 'rejected')->count(),
            'paid' => $normalized->filter(function ($item) {
                return strtolower((string) ($item['order_payment_status'] ?? '')) === 'paid';
            })->count(),
            'failed' => $normalized->filter(function ($item) {
                return in_array(
                    strtolower((string) ($item['order_payment_status'] ?? '')),
                    ['failed', 'rejected'],
                    true
                ) || strtolower((string) ($item['status'] ?? '')) === 'rejected';
            })->count(),
            'retryable' => $normalized->filter(function ($item) {
                return (bool) ($item['can_retry'] ?? false) === true;
            })->count(),
            'refunded' => $normalized->filter(function ($item) {
                return ($item['meta']['refund_status'] ?? null) === 'success'
                    || strtolower((string) ($item['order_payment_status'] ?? '')) === 'refunded';
            })->count(),
            'voided' => $normalized->filter(function ($item) {
                return ($item['meta']['void_status'] ?? null) === 'success'
                    || strtolower((string) ($item['order_payment_status'] ?? '')) === 'voided';
            })->count(),
            'verified_amount' => round(
                $normalized->where('status', 'verified')->sum('amount'),
                2
            ),
            'paid_amount' => round(
                $normalized->filter(function ($item) {
                    return strtolower((string) ($item['order_payment_status'] ?? '')) === 'paid';
                })->sum('amount'),
                2
            ),
            'verification_rate' => $normalized->count() > 0
                ? round(($normalized->where('status', 'verified')->count() / max($normalized->count(), 1)) * 100, 1)
                : 0,
        ];

        return response()->json([
            'success' => true,
            'transactions' => $normalized,
            'summary' => $summary,
        ]);
    }

    public function show(Request $request, $id)
    {
        $restaurantId = $this->resolveRestaurantIdOrFail($request->user());

        $transaction = PaymentTransaction::query()
            ->with(['order'])
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->firstOrFail();

        return response()->json([
            'success' => true,
            'transaction' => $this->transformTransaction($transaction, true),
        ]);
    }

    public function export(Request $request)
    {
        $restaurantId = $this->resolveRestaurantIdOrFail($request->user());

        $transactions = PaymentTransaction::query()
            ->with(['order'])
            ->where('restaurant_id', $restaurantId)
            ->latest()
            ->get();

        $filename = 'payments-reconciliation-' . now()->format('Y-m-d-H-i-s') . '.csv';

        $headers = [
            'Content-Type' => 'text/csv',
            'Content-Disposition' => 'attachment; filename="' . $filename . '"',
        ];

        $callback = function () use ($transactions, $restaurantId) {
            $handle = fopen('php://output', 'w');

            fputcsv($handle, [
                'payment_id',
                'order_id',
                'order_number',
                'customer_name',
                'customer_phone',
                'payment_method',
                'provider',
                'transaction_status',
                'raw_transaction_status',
                'order_payment_status',
                'order_status',
                'amount',
                'currency',
                'reference',
                'verified_at',
                'created_at',
                'updated_at',
            ]);

            foreach ($transactions as $transaction) {
                $order = $transaction->order;
                $normalizedStatus = $this->normalizeTransactionStatus((string) ($transaction->status ?? 'pending'));

                fputcsv($handle, [
                    $transaction->id,
                    $transaction->order_id,
                    $order?->order_number,
                    $order?->customer_name,
                    $order?->customer_phone,
                    $transaction->payment_method,
                    $transaction->provider,
                    $normalizedStatus,
                    $transaction->status,
                    $order?->payment_status,
                    $order?->status,
                    (float) ($transaction->amount ?? 0),
                    $this->resolveTransactionCurrencyCode($transaction, $restaurantId),
                    $transaction->reference,
                    $transaction->verified_at,
                    $transaction->created_at,
                    $transaction->updated_at,
                ]);
            }

            fclose($handle);
        };

        return Response::stream($callback, 200, $headers);
    }

    public function verify(Request $request, $id)
    {
        $restaurantId = $this->resolveRestaurantIdOrFail($request->user());

        $transaction = PaymentTransaction::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->firstOrFail();

        $order = Order::where('id', $transaction->order_id)
            ->where('restaurant_id', $restaurantId)
            ->first();

        $meta = is_array($transaction->meta) ? $transaction->meta : [];
        $statusHistory = $meta['status_history'] ?? [];

        $statusHistory[] = [
            'from' => $transaction->status,
            'to' => 'verified',
            'source' => 'manual_verify',
            'at' => now()->toDateTimeString(),
        ];

        $meta['status_history'] = $statusHistory;
        $meta['last_manual_action'] = [
            'action' => 'verify',
            'at' => now()->toDateTimeString(),
        ];

        $transaction->update([
            'status' => 'verified',
            'verified_at' => now(),
            'meta' => $meta,
        ]);

        if ($order) {
            $order->update([
                'payment_status' => 'paid',
                'status' => $order->status === 'pending' ? 'confirmed' : $order->status,
            ]);

            $freshOrder = $order->fresh();

            event(new OrderUpdated($freshOrder));
            event(new PublicOrderTrackingUpdated($freshOrder));
        }

        return response()->json([
            'success' => true,
            'message' => 'Payment verified successfully.',
            'transaction' => $this->transformTransaction($transaction->fresh('order')),
        ]);
    }

    public function reject(Request $request, $id)
    {
        $restaurantId = $this->resolveRestaurantIdOrFail($request->user());

        $transaction = PaymentTransaction::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->firstOrFail();

        $order = Order::where('id', $transaction->order_id)
            ->where('restaurant_id', $restaurantId)
            ->first();

        $meta = is_array($transaction->meta) ? $transaction->meta : [];
        $statusHistory = $meta['status_history'] ?? [];

        $statusHistory[] = [
            'from' => $transaction->status,
            'to' => 'rejected',
            'source' => 'manual_reject',
            'at' => now()->toDateTimeString(),
        ];

        $meta['status_history'] = $statusHistory;
        $meta['last_manual_action'] = [
            'action' => 'reject',
            'at' => now()->toDateTimeString(),
        ];

        $transaction->update([
            'status' => 'rejected',
            'meta' => $meta,
        ]);

        if ($order) {
            $order->update([
                'payment_status' => 'unpaid',
            ]);

            $freshOrder = $order->fresh();

            event(new OrderUpdated($freshOrder));
            event(new PublicOrderTrackingUpdated($freshOrder));
        }

        return response()->json([
            'success' => true,
            'message' => 'Payment rejected successfully.',
            'transaction' => $this->transformTransaction($transaction->fresh('order')),
        ]);
    }

    public function refund(Request $request, $id)
    {
        $restaurantId = $this->resolveRestaurantIdOrFail($request->user());

        $validated = $request->validate([
            'amount' => 'required|numeric|min:0.01',
        ]);

        $transaction = PaymentTransaction::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->firstOrFail();

        $order = Order::where('id', $transaction->order_id)
            ->where('restaurant_id', $restaurantId)
            ->first();

        if (!$this->canRefund($transaction, $order)) {
            return response()->json([
                'success' => false,
                'message' => 'This payment cannot be refunded.',
            ], 422);
        }

        $settings = Setting::where('restaurant_id', $restaurantId)->first();

        if (!$settings) {
            return response()->json([
                'success' => false,
                'message' => 'Payment settings not found.',
            ], 422);
        }

        $checkoutUrl = trim((string) ($settings->montypay_webhook_secret ?? ''));
        $merchantKey = trim((string) ($settings->montypay_merchant_id ?? ''));
        $password = trim((string) ($settings->montypay_api_key ?? ''));

        if ($checkoutUrl === '' || $merchantKey === '' || $password === '') {
            return response()->json([
                'success' => false,
                'message' => 'MontyPay Checkout URL / Merchant Key / Password are missing.',
            ], 422);
        }

        $paymentId = trim((string) ($transaction->reference ?? ''));

        if ($paymentId === '') {
            return response()->json([
                'success' => false,
                'message' => 'Payment reference is missing.',
            ], 422);
        }

        $amount = number_format((float) $validated['amount'], 2, '.', '');
        $hash = $this->generateRefundHash($paymentId, $amount, $password);

        $response = Http::withHeaders([
            'Content-Type' => 'application/json',
            'Accept' => 'application/json',
        ])->post(rtrim($checkoutUrl, '/') . '/api/v1/payment/refund', [
            'merchant_key' => $merchantKey,
            'payment_id' => $paymentId,
            'amount' => $amount,
            'hash' => $hash,
        ]);

        if (!$response->successful()) {
            return response()->json([
                'success' => false,
                'message' => 'Refund request failed.',
                'error' => $response->body(),
            ], 500);
        }

        $data = $response->json();

        $meta = is_array($transaction->meta) ? $transaction->meta : [];
        $meta['refund_request'] = [
            'amount' => $amount,
            'response' => $data,
            'requested_at' => now()->toDateTimeString(),
        ];
        $meta['refund_status'] = strtolower((string) ($data['result'] ?? 'accepted')) === 'accepted'
            ? 'success'
            : 'pending';

        $transaction->update([
            'meta' => $meta,
        ]);

        if ($order) {
            $order->update([
                'payment_status' => 'refunded',
            ]);

            $freshOrder = $order->fresh();

            event(new OrderUpdated($freshOrder));
            event(new PublicOrderTrackingUpdated($freshOrder));
        }

        return response()->json([
            'success' => true,
            'message' => 'Refund request sent successfully.',
            'data' => $data,
            'transaction' => $this->transformTransaction($transaction->fresh('order')),
        ]);
    }

    public function void(Request $request, $id)
    {
        $restaurantId = $this->resolveRestaurantIdOrFail($request->user());

        $transaction = PaymentTransaction::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->firstOrFail();

        $order = Order::where('id', $transaction->order_id)
            ->where('restaurant_id', $restaurantId)
            ->first();

        if (!$this->canVoid($transaction, $order)) {
            return response()->json([
                'success' => false,
                'message' => 'This payment cannot be voided.',
            ], 422);
        }

        $settings = Setting::where('restaurant_id', $restaurantId)->first();

        if (!$settings) {
            return response()->json([
                'success' => false,
                'message' => 'Payment settings not found.',
            ], 422);
        }

        $checkoutUrl = trim((string) ($settings->montypay_webhook_secret ?? ''));
        $merchantKey = trim((string) ($settings->montypay_merchant_id ?? ''));
        $password = trim((string) ($settings->montypay_api_key ?? ''));

        if ($checkoutUrl === '' || $merchantKey === '' || $password === '') {
            return response()->json([
                'success' => false,
                'message' => 'MontyPay Checkout URL / Merchant Key / Password are missing.',
            ], 422);
        }

        $paymentId = trim((string) ($transaction->reference ?? ''));

        if ($paymentId === '') {
            return response()->json([
                'success' => false,
                'message' => 'Payment reference is missing.',
            ], 422);
        }

        $hash = $this->generateVoidHash($paymentId, $password);

        $response = Http::withHeaders([
            'Content-Type' => 'application/json',
            'Accept' => 'application/json',
        ])->post(rtrim($checkoutUrl, '/') . '/api/v1/payment/void', [
            'merchant_key' => $merchantKey,
            'payment_id' => $paymentId,
            'hash' => $hash,
        ]);

        if (!$response->successful()) {
            return response()->json([
                'success' => false,
                'message' => 'Void request failed.',
                'error' => $response->body(),
            ], 500);
        }

        $data = $response->json();

        $meta = is_array($transaction->meta) ? $transaction->meta : [];
        $meta['void_request'] = [
            'response' => $data,
            'requested_at' => now()->toDateTimeString(),
        ];
        $meta['void_status'] = strtolower((string) ($data['status'] ?? '')) === 'success'
            || strtolower((string) ($data['payment_status'] ?? '')) === 'void'
            ? 'success'
            : 'pending';

        $transaction->update([
            'meta' => $meta,
        ]);

        if ($order) {
            $order->update([
                'payment_status' => 'voided',
            ]);

            $freshOrder = $order->fresh();

            event(new OrderUpdated($freshOrder));
            event(new PublicOrderTrackingUpdated($freshOrder));
        }

        return response()->json([
            'success' => true,
            'message' => 'Void request sent successfully.',
            'data' => $data,
            'transaction' => $this->transformTransaction($transaction->fresh('order')),
        ]);
    }

    public function retry(Request $request, $id)
    {
        $restaurantId = $this->resolveRestaurantIdOrFail($request->user());

        $transaction = PaymentTransaction::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->firstOrFail();

        $order = Order::where('id', $transaction->order_id)
            ->where('restaurant_id', $restaurantId)
            ->first();

        if (!$this->canRetry($transaction, $order)) {
            return response()->json([
                'success' => false,
                'message' => 'This payment cannot be retried.',
            ], 422);
        }

        $settings = Setting::where('restaurant_id', $restaurantId)->first();

        if (!$settings) {
            return response()->json([
                'success' => false,
                'message' => 'Payment settings not found.',
            ], 422);
        }

        $checkoutUrl = trim((string) ($settings->montypay_webhook_secret ?? ''));
        $merchantKey = trim((string) ($settings->montypay_merchant_id ?? ''));
        $password = trim((string) ($settings->montypay_api_key ?? ''));

        if ($checkoutUrl === '' || $merchantKey === '' || $password === '') {
            return response()->json([
                'success' => false,
                'message' => 'MontyPay Checkout URL / Merchant Key / Password are missing.',
            ], 422);
        }

        $paymentId = trim((string) ($transaction->reference ?? ''));

        if ($paymentId === '') {
            return response()->json([
                'success' => false,
                'message' => 'Payment reference is missing.',
            ], 422);
        }

        $hash = $this->generateRetryHash($paymentId, $password);

        $response = Http::withHeaders([
            'Content-Type' => 'application/json',
            'Accept' => 'application/json',
        ])->post(rtrim($checkoutUrl, '/') . '/api/v1/payment/retry', [
            'merchant_key' => $merchantKey,
            'payment_id' => $paymentId,
            'hash' => $hash,
        ]);

        if (!$response->successful()) {
            return response()->json([
                'success' => false,
                'message' => 'Retry request failed.',
                'error' => $response->body(),
            ], 500);
        }

        $data = $response->json();

        $meta = is_array($transaction->meta) ? $transaction->meta : [];
        $retryHistory = $meta['retry_history'] ?? [];
        $retryHistory[] = [
            'requested_at' => now()->toDateTimeString(),
            'response' => $data,
        ];
        $meta['retry_history'] = $retryHistory;
        $meta['last_retry_response'] = $data;

        $statusHistory = $meta['status_history'] ?? [];
        $statusHistory[] = [
            'from' => $transaction->status,
            'to' => 'pending',
            'source' => 'retry_request',
            'at' => now()->toDateTimeString(),
        ];
        $meta['status_history'] = $statusHistory;

        $transaction->update([
            'status' => 'pending',
            'meta' => $meta,
        ]);

        if ($order && in_array((string) $order->payment_status, ['failed', 'rejected'], true)) {
            $order->update([
                'payment_status' => 'pending',
            ]);

            $freshOrder = $order->fresh();

            event(new OrderUpdated($freshOrder));
            event(new PublicOrderTrackingUpdated($freshOrder));
        } elseif ($order) {
            $freshOrder = $order->fresh();

            event(new OrderUpdated($freshOrder));
            event(new PublicOrderTrackingUpdated($freshOrder));
        }

        return response()->json([
            'success' => true,
            'message' => 'Retry request sent successfully.',
            'data' => $data,
            'transaction' => $this->transformTransaction($transaction->fresh('order')),
        ]);
    }

    private function transformTransaction(PaymentTransaction $transaction, bool $withDiagnostics = false): array
    {
        $order = $transaction->order;
        $meta = is_array($transaction->meta) ? $transaction->meta : [];
        $proofImageUrl = $this->resolveProofImageUrl($transaction, $meta);

        $rawStatus = strtolower((string) ($transaction->status ?? 'pending'));
        $normalizedStatus = $this->normalizeTransactionStatus($rawStatus);

        $base = [
            'id' => $transaction->id,
            'order_id' => $transaction->order_id,
            'order_number' => $order?->order_number,
            'customer_name' => $order?->customer_name,
            'customer_phone' => $order?->customer_phone,
            'payment_method' => $transaction->payment_method ?: 'unknown',
            'provider' => $transaction->provider ?: 'unknown',
            'status' => $normalizedStatus,
            'raw_status' => $rawStatus,
            'amount' => (float) ($transaction->amount ?? 0),
            'currency' => $this->resolveTransactionCurrencyCode(
                $transaction,
                $transaction->restaurant_id ? (int) $transaction->restaurant_id : null
            ),
            'reference' => $transaction->reference ?: '',
            'payment_link' => $transaction->payment_link ?: '',
            'proof_note' => $transaction->proof_note,
            'proof_image' => $proofImageUrl,
            'proof_image_url' => $proofImageUrl,
            'verified_at' => $transaction->verified_at,
            'created_at' => $transaction->created_at,
            'updated_at' => $transaction->updated_at,
            'order_payment_status' => $order?->payment_status ?: 'pending',
            'order_status' => $order?->status ?: 'pending',
            'can_refund' => $this->canRefund($transaction, $order),
            'can_void' => $this->canVoid($transaction, $order),
            'can_retry' => $this->canRetry($transaction, $order),
            'meta' => $meta,
        ];

        if ($withDiagnostics) {
            $base['diagnostics'] = [
                'duplicate_callback_count' => (int) ($meta['duplicate_callback_count'] ?? 0),
                'last_callback_received_at' => $meta['last_callback_received_at'] ?? null,
                'last_status_checked_at' => $meta['last_status_checked_at'] ?? null,
                'callback_history' => $meta['callback_history'] ?? [],
                'status_history' => $meta['status_history'] ?? [],
                'retry_history' => $meta['retry_history'] ?? [],
                'last_retry_response' => $meta['last_retry_response'] ?? null,
                'session_response' => $meta['session_response'] ?? null,
                'status_response' => $meta['status_response'] ?? null,
                'callback_payload' => $meta['callback_payload'] ?? null,
                'refund_request' => $meta['refund_request'] ?? null,
                'void_request' => $meta['void_request'] ?? null,
                'raw_error' =>
                    $meta['status_response']['raw_error'] ??
                    $meta['status_response']['exception'] ??
                    null,
            ];
        }

        return $base;
    }

    private function resolveProofImageUrl(PaymentTransaction $transaction, array $meta = []): ?string
    {
        $proofPath = $transaction->proof_image
            ?: data_get($meta, 'last_proof.image')
            ?: data_get($meta, 'proof_image');

        if (!$proofPath) {
            $proofHistory = $meta['proof_history'] ?? [];
            if (is_array($proofHistory)) {
                $lastProof = end($proofHistory);
                $proofPath = is_array($lastProof) ? ($lastProof['image'] ?? null) : null;
            }
        }

        $normalized = app(PublicMediaStorage::class)->publicUrl($proofPath);
        if ($normalized !== null && str_starts_with($normalized, '/')) {
            return url($normalized);
        }
        return $normalized;
    }

    private function normalizeTransactionStatus(string $status): string
    {
        $status = strtolower(trim($status));

        return match ($status) {
            'paid', 'verified', 'success', 'approved', 'captured' => 'verified',
            'failed', 'rejected', 'declined', 'error', 'cancelled', 'canceled', 'void', 'voided' => 'rejected',
            'refund', 'refunded' => 'refunded',
            'pending', 'processing', '' => 'pending',
            default => $status,
        };
    }

    private function canRefund(PaymentTransaction $transaction, ?Order $order): bool
    {
        if ($transaction->provider !== 'montypay') {
            return false;
        }

        if ($transaction->payment_method !== 'card') {
            return false;
        }

        if (!$order) {
            return false;
        }

        if ($this->normalizeTransactionStatus((string) $transaction->status) !== 'verified') {
            return false;
        }

        return !in_array(
            strtolower((string) $order->payment_status),
            ['refunded', 'voided', 'failed'],
            true
        );
    }

    private function canVoid(PaymentTransaction $transaction, ?Order $order): bool
    {
        if ($transaction->provider !== 'montypay') {
            return false;
        }

        if ($transaction->payment_method !== 'card') {
            return false;
        }

        if (!$order) {
            return false;
        }

        if ($this->normalizeTransactionStatus((string) $transaction->status) !== 'verified') {
            return false;
        }

        return !in_array(
            strtolower((string) $order->payment_status),
            ['voided', 'refunded', 'failed'],
            true
        );
    }

    private function canRetry(PaymentTransaction $transaction, ?Order $order): bool
    {
        if ($transaction->provider !== 'montypay') {
            return false;
        }

        if ($transaction->payment_method !== 'card') {
            return false;
        }

        if (!$order) {
            return false;
        }

        $normalizedStatus = $this->normalizeTransactionStatus((string) ($transaction->status ?? 'pending'));
        $orderPaymentStatus = strtolower((string) ($order->payment_status ?? ''));

        return in_array($normalizedStatus, ['rejected'], true)
            || in_array($orderPaymentStatus, ['failed', 'rejected'], true);
    }

    private function generateRefundHash(string $paymentId, string $amount, string $password): string
    {
        $toMd5 = strtoupper($paymentId . $amount . $password);
        return sha1(md5($toMd5));
    }

    private function generateVoidHash(string $paymentId, string $password): string
    {
        $toMd5 = strtoupper($paymentId . $password);
        return sha1(md5($toMd5));
    }

    private function generateRetryHash(string $paymentId, string $password): string
    {
        $toMd5 = strtoupper($paymentId . $password);
        return sha1(md5($toMd5));
    }

    private function resolveRestaurantIdOrFail($user): int
    {
        $restaurantId = $this->resolveRestaurantId($user);

        if (!$restaurantId) {
            abort(response()->json([
                'success' => false,
                'message' => 'Restaurant context not found for this user.',
            ], 422));
        }

        return $restaurantId;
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
