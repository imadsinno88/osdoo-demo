<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PaymentMethod;
use App\Models\Restaurant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class PaymentMethodController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'No restaurant context found for this user.',
            ], 422);
        }

        $methods = PaymentMethod::query()
            ->where('restaurant_id', $restaurantId)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->map(fn ($method) => $this->transformMethod($method))
            ->values();

        return response()->json([
            'success' => true,
            'payment_methods' => $methods,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'No restaurant context found for this user.',
            ], 422);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'type' => 'required|string|max:100',
            'is_active' => 'nullable|boolean',
            'phone' => 'nullable|string|max:255',
            'account_name' => 'nullable|string|max:255',
            'account_number' => 'nullable|string|max:255',
            'instructions' => 'nullable|string',
            'payment_link' => 'nullable|url|max:2048',
            'config' => 'nullable|array',
            'sort_order' => 'nullable|integer|min:0',
        ]);

        $type = $this->normalizeType($validated['type']);

        $method = PaymentMethod::create([
            'restaurant_id' => $restaurantId,
            'name' => trim($validated['name']),
            'type' => $type,
            'is_active' => (bool) ($validated['is_active'] ?? true),
            'phone' => $this->nullableTrim($validated['phone'] ?? null),
            'account_name' => $this->nullableTrim($validated['account_name'] ?? null),
            'account_number' => $this->nullableTrim($validated['account_number'] ?? null),
            'instructions' => $this->nullableTrim($validated['instructions'] ?? null),
            'payment_link' => $this->nullableTrim($validated['payment_link'] ?? null),
            'config' => $validated['config'] ?? null,
            'sort_order' => (int) ($validated['sort_order'] ?? 0),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Payment method created successfully.',
            'payment_method' => $this->transformMethod($method),
        ]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'No restaurant context found for this user.',
            ], 422);
        }

        $method = PaymentMethod::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->first();

        if (!$method) {
            return response()->json([
                'success' => false,
                'message' => 'Payment method not found.',
            ], 404);
        }

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'type' => 'sometimes|required|string|max:100',
            'is_active' => 'nullable|boolean',
            'phone' => 'nullable|string|max:255',
            'account_name' => 'nullable|string|max:255',
            'account_number' => 'nullable|string|max:255',
            'instructions' => 'nullable|string',
            'payment_link' => 'nullable|url|max:2048',
            'config' => 'nullable|array',
            'sort_order' => 'nullable|integer|min:0',
        ]);

        $method->update([
            'name' => array_key_exists('name', $validated)
                ? trim($validated['name'])
                : $method->name,
            'type' => array_key_exists('type', $validated)
                ? $this->normalizeType($validated['type'])
                : $method->type,
            'is_active' => array_key_exists('is_active', $validated)
                ? (bool) $validated['is_active']
                : $method->is_active,
            'phone' => array_key_exists('phone', $validated)
                ? $this->nullableTrim($validated['phone'])
                : $method->phone,
            'account_name' => array_key_exists('account_name', $validated)
                ? $this->nullableTrim($validated['account_name'])
                : $method->account_name,
            'account_number' => array_key_exists('account_number', $validated)
                ? $this->nullableTrim($validated['account_number'])
                : $method->account_number,
            'instructions' => array_key_exists('instructions', $validated)
                ? $this->nullableTrim($validated['instructions'])
                : $method->instructions,
            'payment_link' => array_key_exists('payment_link', $validated)
                ? $this->nullableTrim($validated['payment_link'])
                : $method->payment_link,
            'config' => array_key_exists('config', $validated)
                ? $validated['config']
                : $method->config,
            'sort_order' => array_key_exists('sort_order', $validated)
                ? (int) $validated['sort_order']
                : $method->sort_order,
        ]);

        $method->refresh();

        return response()->json([
            'success' => true,
            'message' => 'Payment method updated successfully.',
            'payment_method' => $this->transformMethod($method),
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'No restaurant context found for this user.',
            ], 422);
        }

        $method = PaymentMethod::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->first();

        if (!$method) {
            return response()->json([
                'success' => false,
                'message' => 'Payment method not found.',
            ], 404);
        }

        $method->delete();

        return response()->json([
            'success' => true,
            'message' => 'Payment method deleted successfully.',
        ]);
    }

    private function transformMethod(PaymentMethod $method): array
    {
        return [
            'id' => $method->id,
            'restaurant_id' => $method->restaurant_id,
            'name' => $method->name,
            'type' => $this->normalizeType($method->type),
            'is_active' => (bool) $method->is_active,
            'phone' => $method->phone,
            'account_name' => $method->account_name,
            'account_number' => $method->account_number,
            'instructions' => $method->instructions,
            'payment_link' => $method->payment_link,
            'config' => $method->config,
            'sort_order' => (int) ($method->sort_order ?? 0),
            'created_at' => $method->created_at,
            'updated_at' => $method->updated_at,
        ];
    }

    private function normalizeType(?string $type): string
    {
        $value = strtolower(trim((string) $type));

        if (in_array($value, ['monty_pay', 'montypay', 'tap', 'tap_payments', 'tap payments', 'stripe', 'gateway', 'online_card', 'online-card', 'card_gateway', 'card'], true)) {
            return 'card';
        }

        if (in_array($value, ['whish', 'whish money', 'whish_money'], true)) {
            return 'whish_money';
        }

        if (in_array($value, ['cod', 'cash', 'cash_on_delivery', 'cash on delivery'], true)) {
            return 'cod';
        }

        if (in_array($value, ['manual', 'traditional', 'bank', 'bank_transfer'], true)) {
            return 'manual';
        }

        return 'manual';
    }

    private function nullableTrim($value): ?string
    {
        if ($value === null) {
            return null;
        }

        $value = trim((string) $value);

        return $value === '' ? null : $value;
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