<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Support\PublicMediaStorage;
use App\Support\ResolvesCurrency;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PaymentProofController extends Controller
{
    use ResolvesCurrency;

    private const PROOF_IMAGE_RULES = ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'];

    private const UNAUTHORIZED_UPLOAD_MESSAGE = 'You are not authorized to submit payment proof for this order.';

    public function submit(Request $request, string $orderNumber)
    {
        $validated = $request->validate([
            'order_access_token' => 'required|string|size:64',
            'reference' => 'nullable|string|max:255',
            'proof_note' => 'nullable|string|max:500',
            'proof_image' => self::PROOF_IMAGE_RULES,
        ]);

        $order = Order::with('restaurant')
            ->where('order_number', $orderNumber)
            ->first();

        if (
            !$order
            || !is_string($order->order_access_token)
            || !hash_equals($order->order_access_token, (string) $validated['order_access_token'])
        ) {
            return $this->unauthorizedUploadResponse();
        }

        return $this->saveProof(
            $order,
            $request->file('proof_image'),
            $request->input('proof_note'),
            $request->input('reference'),
            true
        );
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'order_id' => 'required|integer|min:1',
            'reference' => 'nullable|string|max:255',
            'note' => 'nullable|string|max:500',
            'image' => self::PROOF_IMAGE_RULES,
        ]);

        $order = $this->resolveAuthorizedOrder($request, (int) $validated['order_id']);

        if (!$order) {
            return $this->unauthorizedUploadResponse();
        }

        return $this->saveProof(
            $order,
            $request->file('image'),
            $request->input('note'),
            $request->input('reference'),
            false
        );
    }

    private function resolveAuthorizedOrder(Request $request, int $orderId): ?Order
    {
        $user = $request->user();

        if (!$user) {
            return null;
        }

        $query = Order::with('restaurant')
            ->whereKey($orderId);

        $role = strtolower(str_replace('-', '_', (string) $user->role));

        if (in_array($role, ['admin', 'super_admin'], true)) {
            return $query->first();
        }

        if ($user->restaurant_id) {
            return $query
                ->where('restaurant_id', $user->restaurant_id)
                ->first();
        }

        return $query
            ->where('user_id', $user->id)
            ->first();
    }

    private function unauthorizedUploadResponse(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => self::UNAUTHORIZED_UPLOAD_MESSAGE,
        ], 403);
    }

    private function saveProof(Order $order, $image, ?string $note = null, ?string $reference = null, bool $publicResponse = false)
    {
        $path = app(PublicMediaStorage::class)->store($image, 'payment-proofs');
        $currency = $this->resolveOrderCurrencyCode($order);

        $transaction = PaymentTransaction::where('order_id', $order->id)
            ->latest()
            ->first();

        if (!$transaction) {
            $transaction = PaymentTransaction::create([
                'order_id' => $order->id,
                'restaurant_id' => $order->restaurant_id,
                'payment_method' => 'manual',
                'provider' => 'whish',
                'amount' => $order->total,
                'currency' => $currency,
                'status' => 'pending',
                'reference' => $reference ?: Str::uuid(),
            ]);
        }

        $meta = is_array($transaction->meta) ? $transaction->meta : [];

        $proofHistory = $meta['proof_history'] ?? [];

        $proofHistory[] = [
            'image' => $path,
            'note' => $note,
            'reference' => $reference,
            'uploaded_at' => now()->toDateTimeString(),
        ];

        $meta['proof_history'] = $proofHistory;
        $meta['last_proof'] = end($proofHistory);

        $statusHistory = $meta['status_history'] ?? [];
        $statusHistory[] = [
            'from' => $transaction->status,
            'to' => 'pending',
            'source' => 'proof_upload',
            'at' => now()->toDateTimeString(),
        ];
        $meta['status_history'] = $statusHistory;

        $transaction->update([
            'proof_image' => $path,
            'proof_note' => $note,
            'reference' => $reference ?: $transaction->reference,
            'status' => 'pending',
            'currency' => $currency,
            'meta' => $meta,
        ]);

        if ($order->payment_status !== 'paid') {
            $order->update([
                'payment_status' => 'pending',
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Payment proof submitted successfully.',
            'transaction' => $this->transformTransaction($transaction->fresh('order'), $publicResponse),
        ]);
    }

    /**
     * 🔴 same contract as PaymentTransactionController
     */
    private function transformTransaction($transaction, bool $publicResponse = false)
    {
        $order = $transaction->order;
        $meta = is_array($transaction->meta) ? $transaction->meta : [];
        $proofImageUrl = $this->resolveProofImageUrl($transaction, $meta);

        $rawStatus = strtolower((string) ($transaction->status ?? 'pending'));

        $normalizedStatus = match ($rawStatus) {
            'paid', 'verified', 'success' => 'verified',
            'failed', 'rejected' => 'rejected',
            default => 'pending',
        };

        $payload = [
            'id' => $transaction->id,
            'order_id' => $transaction->order_id,
            'order_number' => $order?->order_number,
            'customer_name' => $this->maskCustomerName($order?->customer_name),
            'payment_method' => $transaction->payment_method,
            'provider' => $transaction->provider,
            'status' => $normalizedStatus,
            'raw_status' => $rawStatus,
            'amount' => (float) ($transaction->amount ?? 0),
            'currency' => $this->resolveTransactionCurrencyCode(
                $transaction,
                $order?->restaurant_id ? (int) $order->restaurant_id : null
            ),
            'reference' => $transaction->reference,
            'proof_image' => $proofImageUrl,
            'proof_image_url' => $proofImageUrl,
            'proof_note' => $transaction->proof_note,
            'order_payment_status' => $order?->payment_status,
            'order_status' => $order?->status,
            'created_at' => $transaction->created_at,
        ];

        if (!$publicResponse) {
            $payload['meta'] = $meta;
        }

        return $payload;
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

    private function maskCustomerName(?string $name): ?string
    {
        $value = trim((string) $name);

        if ($value === '') {
            return null;
        }

        $parts = preg_split('/\s+/u', $value, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        if ($parts === []) {
            return null;
        }

        return collect($parts)
            ->map(function (string $part) {
                $length = mb_strlen($part);

                if ($length <= 1) {
                    return $part;
                }

                return mb_substr($part, 0, 1) . str_repeat('*', max(1, $length - 1));
            })
            ->implode(' ');
    }
}
