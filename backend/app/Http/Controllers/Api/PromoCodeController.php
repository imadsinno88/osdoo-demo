<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PromoCode;
use App\Models\Restaurant;
use App\Support\ResolvesCurrency;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rule;

/**
 * Promo Codes — owner-dashboard CRUD.
 *
 * Every action is restaurant-scoped: we resolve the caller's
 * restaurant from the authenticated user and every query is filtered
 * by `restaurant_id`, matching the pattern used throughout the app
 * (see PaymentMethodController::resolveRestaurantId).
 *
 * Mutations supported:
 *
 *     GET    /promo-codes              list
 *     POST   /promo-codes              create
 *     GET    /promo-codes/{id}         show
 *     PUT    /promo-codes/{id}         update (full)
 *     PATCH  /promo-codes/{id}/toggle  enable/disable
 *     DELETE /promo-codes/{id}         destroy
 *
 * Out of scope: consumption tracking (handled by
 * PublicOrderController during order placement).
 */
class PromoCodeController extends Controller
{
    use ResolvesCurrency;

    public function index(Request $request): JsonResponse
    {
        $restaurantId = $this->resolveRestaurantId($request->user());
        if (!$restaurantId) {
            return $this->noRestaurantResponse();
        }

        $promos = PromoCode::query()
            ->where('restaurant_id', $restaurantId)
            ->orderByDesc('is_active')
            ->orderByDesc('id')
            ->get()
            ->map(fn (PromoCode $p) => $this->transform($p))
            ->values();

        return response()->json([
            'success' => true,
            'currency' => $this->resolveRestaurantCurrencyCode($restaurantId),
            'promo_codes' => $promos,
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $restaurantId = $this->resolveRestaurantId($request->user());
        if (!$restaurantId) {
            return $this->noRestaurantResponse();
        }

        $promo = PromoCode::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->first();

        if (!$promo) {
            return response()->json([
                'success' => false,
                'message' => 'Promo code not found.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'currency' => $this->resolveRestaurantCurrencyCode($restaurantId),
            'promo_code' => $this->transform($promo),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $restaurantId = $this->resolveRestaurantId($request->user());
        if (!$restaurantId) {
            return $this->noRestaurantResponse();
        }

        $validated = $request->validate([
            'code' => [
                'required',
                'string',
                'max:64',
                Rule::unique('promo_codes', 'code')
                    ->where(fn ($q) => $q->where('restaurant_id', $restaurantId)),
            ],
            'type' => ['required', 'string', Rule::in(['percent', 'fixed'])],
            'value' => ['required', 'numeric', 'min:0'],
            'min_order' => ['nullable', 'numeric', 'min:0'],
            'max_discount' => ['nullable', 'numeric', 'min:0'],
            'expires_at' => ['nullable', 'date'],
            'usage_limit' => ['nullable', 'integer', 'min:1'],
            'is_active' => ['nullable', 'boolean'],
        ], [
            'code.unique' => 'A promo code with this name already exists.',
        ]);

        $this->guardValueForType($validated);

        $promo = PromoCode::create([
            'restaurant_id' => $restaurantId,
            'code' => $this->normalizeCode($validated['code']),
            'type' => $validated['type'],
            'value' => round((float) $validated['value'], 2),
            'min_order' => isset($validated['min_order'])
                ? round((float) $validated['min_order'], 2)
                : null,
            'max_discount' => isset($validated['max_discount'])
                ? round((float) $validated['max_discount'], 2)
                : null,
            'expires_at' => $validated['expires_at'] ?? null,
            'usage_limit' => isset($validated['usage_limit'])
                ? (int) $validated['usage_limit']
                : null,
            'used_count' => 0,
            'is_active' => array_key_exists('is_active', $validated)
                ? (bool) $validated['is_active']
                : true,
        ]);

        return response()->json([
            'success' => true,
            'currency' => $this->resolveRestaurantCurrencyCode($restaurantId),
            'promo_code' => $this->transform($promo),
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $restaurantId = $this->resolveRestaurantId($request->user());
        if (!$restaurantId) {
            return $this->noRestaurantResponse();
        }

        $promo = PromoCode::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->first();

        if (!$promo) {
            return response()->json([
                'success' => false,
                'message' => 'Promo code not found.',
            ], 404);
        }

        $validated = $request->validate([
            'code' => [
                'required',
                'string',
                'max:64',
                Rule::unique('promo_codes', 'code')
                    ->ignore($promo->id)
                    ->where(fn ($q) => $q->where('restaurant_id', $restaurantId)),
            ],
            'type' => ['required', 'string', Rule::in(['percent', 'fixed'])],
            'value' => ['required', 'numeric', 'min:0'],
            'min_order' => ['nullable', 'numeric', 'min:0'],
            'max_discount' => ['nullable', 'numeric', 'min:0'],
            'expires_at' => ['nullable', 'date'],
            'usage_limit' => ['nullable', 'integer', 'min:1'],
            'is_active' => ['nullable', 'boolean'],
        ], [
            'code.unique' => 'A promo code with this name already exists.',
        ]);

        $this->guardValueForType($validated);

        $promo->update([
            'code' => $this->normalizeCode($validated['code']),
            'type' => $validated['type'],
            'value' => round((float) $validated['value'], 2),
            'min_order' => isset($validated['min_order'])
                ? round((float) $validated['min_order'], 2)
                : null,
            'max_discount' => isset($validated['max_discount'])
                ? round((float) $validated['max_discount'], 2)
                : null,
            'expires_at' => $validated['expires_at'] ?? null,
            'usage_limit' => isset($validated['usage_limit'])
                ? (int) $validated['usage_limit']
                : null,
            'is_active' => array_key_exists('is_active', $validated)
                ? (bool) $validated['is_active']
                : (bool) $promo->is_active,
        ]);

        return response()->json([
            'success' => true,
            'currency' => $this->resolveRestaurantCurrencyCode($restaurantId),
            'promo_code' => $this->transform($promo->fresh()),
        ]);
    }

    public function toggle(Request $request, int $id): JsonResponse
    {
        $restaurantId = $this->resolveRestaurantId($request->user());
        if (!$restaurantId) {
            return $this->noRestaurantResponse();
        }

        $promo = PromoCode::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->first();

        if (!$promo) {
            return response()->json([
                'success' => false,
                'message' => 'Promo code not found.',
            ], 404);
        }

        $validated = $request->validate([
            'is_active' => ['nullable', 'boolean'],
        ]);

        $next = array_key_exists('is_active', $validated)
            ? (bool) $validated['is_active']
            : !(bool) $promo->is_active;

        $promo->update(['is_active' => $next]);

        return response()->json([
            'success' => true,
            'currency' => $this->resolveRestaurantCurrencyCode($restaurantId),
            'promo_code' => $this->transform($promo->fresh()),
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $restaurantId = $this->resolveRestaurantId($request->user());
        if (!$restaurantId) {
            return $this->noRestaurantResponse();
        }

        $promo = PromoCode::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->first();

        if (!$promo) {
            return response()->json([
                'success' => false,
                'message' => 'Promo code not found.',
            ], 404);
        }

        $promo->delete();

        return response()->json([
            'success' => true,
            'message' => 'Promo code deleted.',
        ]);
    }

    private function transform(PromoCode $promo): array
    {
        return [
            'id' => $promo->id,
            'code' => strtoupper((string) $promo->code),
            'type' => strtolower((string) $promo->type) === 'fixed' ? 'fixed' : 'percent',
            'currency' => $this->resolveRestaurantCurrencyCode(
                $promo->restaurant_id ? (int) $promo->restaurant_id : null
            ),
            'value' => (float) $promo->value,
            'min_order' => $promo->min_order !== null ? (float) $promo->min_order : null,
            'max_discount' => $promo->max_discount !== null
                ? (float) $promo->max_discount
                : null,
            'expires_at' => optional($promo->expires_at)->toIso8601String(),
            'usage_limit' => $promo->usage_limit !== null ? (int) $promo->usage_limit : null,
            'used_count' => (int) ($promo->used_count ?? 0),
            'is_active' => (bool) $promo->is_active,
            'is_expired' => $promo->isExpired(),
            'created_at' => optional($promo->created_at)->toIso8601String(),
            'updated_at' => optional($promo->updated_at)->toIso8601String(),
        ];
    }

    private function normalizeCode(string $value): string
    {
        return strtoupper(trim($value));
    }

    private function guardValueForType(array $validated): void
    {
        if (
            isset($validated['type'], $validated['value']) &&
            $validated['type'] === 'percent' &&
            (float) $validated['value'] > 100.0
        ) {
            abort(response()->json([
                'success' => false,
                'message' => 'Percent value cannot exceed 100.',
                'errors' => ['value' => ['Percent value cannot exceed 100.']],
            ], 422));
        }
    }

    private function noRestaurantResponse(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => 'No restaurant context found for this user.',
        ], 422);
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
