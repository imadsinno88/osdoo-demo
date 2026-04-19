<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\PaymentTransaction;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class PaymentProofController extends Controller
{
    public function store(Request $request)
    {
        $request->validate([
            'order_id' => 'required|exists:orders,id',
            'note' => 'nullable|string|max:500',
            'image' => 'required|image|max:5120',
        ]);

        $order = Order::with('restaurant')->findOrFail($request->order_id);

        // 🔴 upload image
        $path = $request->file('image')->store('payment-proofs', 'public');

        // 🔴 get or create transaction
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
                'currency' => 'USD',
                'status' => 'pending',
                'reference' => Str::uuid(),
            ]);
        }

        // 🔴 update meta
        $meta = is_array($transaction->meta) ? $transaction->meta : [];

        $proofHistory = $meta['proof_history'] ?? [];

        $proofHistory[] = [
            'image' => $path,
            'note' => $request->note,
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

        // 🔴 update transaction
        $transaction->update([
            'proof_image' => $path,
            'proof_note' => $request->note,
            'status' => 'pending',
            'meta' => $meta,
        ]);

        // 🔴 keep order consistent
        if ($order->payment_status !== 'paid') {
            $order->update([
                'payment_status' => 'pending',
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Payment proof submitted successfully.',
            'transaction' => $this->transformTransaction($transaction->fresh('order')),
        ]);
    }

    /**
     * 🔴 same contract as PaymentTransactionController
     */
    private function transformTransaction($transaction)
    {
        $order = $transaction->order;
        $meta = is_array($transaction->meta) ? $transaction->meta : [];

        $rawStatus = strtolower((string) ($transaction->status ?? 'pending'));

        $normalizedStatus = match ($rawStatus) {
            'paid', 'verified', 'success' => 'verified',
            'failed', 'rejected' => 'rejected',
            default => 'pending',
        };

        return [
            'id' => $transaction->id,
            'order_id' => $transaction->order_id,
            'order_number' => $order?->order_number,
            'customer_name' => $order?->customer_name,
            'customer_phone' => $order?->customer_phone,
            'payment_method' => $transaction->payment_method,
            'provider' => $transaction->provider,
            'status' => $normalizedStatus,
            'raw_status' => $rawStatus,
            'amount' => (float) ($transaction->amount ?? 0),
            'currency' => $transaction->currency ?? 'USD',
            'reference' => $transaction->reference,
            'proof_image' => $transaction->proof_image,
            'proof_note' => $transaction->proof_note,
            'order_payment_status' => $order?->payment_status,
            'order_status' => $order?->status,
            'meta' => $meta,
            'created_at' => $transaction->created_at,
        ];
    }
}