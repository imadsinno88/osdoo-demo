<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Brand;
use App\Models\Item;
use App\Models\MarketplaceCategory;
use App\Models\MarketplacePromotion;
use App\Models\Restaurant;
use App\Services\PlanEnforcement;
use App\Support\ResolvesRestaurantContext;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class MarketplacePromotionController extends Controller
{
    use ResolvesRestaurantContext;

    public function index(Request $request): JsonResponse
    {
        $restaurant = $this->resolveMarketplaceRestaurantForUser($request->user());

        if (!$restaurant) {
            return $this->retailOnly();
        }

        $promotions = MarketplacePromotion::query()
            ->where('restaurant_id', $restaurant->id)
            ->with(['item', 'marketplaceCategory', 'brand'])
            ->orderBy('sort_order')
            ->orderByDesc('id')
            ->get();

        return response()->json([
            'success' => true,
            'promotions' => $promotions->map(
                fn (MarketplacePromotion $promotion) => $this->serializePromotion($promotion)
            )->values(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $restaurant = $this->resolveMarketplaceRestaurantForUser($request->user());

        if (!$restaurant) {
            return $this->retailOnly();
        }

        if ($limitResponse = PlanEnforcement::ensureWithinLimit(
            $restaurant,
            'max_marketplace_promotions',
            MarketplacePromotion::query()->where('restaurant_id', $restaurant->id)->count(),
            'Your plan limit for promotions has been reached.'
        )) {
            return $limitResponse;
        }

        $validated = $this->validatePromotion($request);
        [$itemId, $categoryId, $brandId] = $this->resolveTargets($validated, $restaurant->id);

        $promotion = MarketplacePromotion::query()->create([
            'restaurant_id' => $restaurant->id,
            'title' => trim($validated['title']),
            'type' => $validated['type'],
            'value' => (float) $validated['value'],
            'applies_to' => $validated['applies_to'],
            'item_id' => $itemId,
            'marketplace_category_id' => $categoryId,
            'brand_id' => $brandId,
            'starts_at' => Carbon::parse($validated['starts_at']),
            'ends_at' => Carbon::parse($validated['ends_at']),
            'is_active' => (bool) ($validated['is_active'] ?? true),
            'sort_order' => (int) ($validated['sort_order'] ?? 0),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Promotion created successfully.',
            'promotion' => $this->serializePromotion($promotion->load(['item', 'marketplaceCategory', 'brand'])),
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $restaurant = $this->resolveMarketplaceRestaurantForUser($request->user());

        if (!$restaurant) {
            return $this->retailOnly();
        }

        $promotion = MarketplacePromotion::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($id)
            ->first();

        if (!$promotion) {
            return response()->json([
                'success' => false,
                'message' => 'Promotion not found.',
            ], 404);
        }

        $validated = $this->validatePromotion($request);
        [$itemId, $categoryId, $brandId] = $this->resolveTargets($validated, $restaurant->id);

        $promotion->update([
            'title' => trim($validated['title']),
            'type' => $validated['type'],
            'value' => (float) $validated['value'],
            'applies_to' => $validated['applies_to'],
            'item_id' => $itemId,
            'marketplace_category_id' => $categoryId,
            'brand_id' => $brandId,
            'starts_at' => Carbon::parse($validated['starts_at']),
            'ends_at' => Carbon::parse($validated['ends_at']),
            'is_active' => (bool) ($validated['is_active'] ?? $promotion->is_active),
            'sort_order' => (int) ($validated['sort_order'] ?? $promotion->sort_order ?? 0),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Promotion updated successfully.',
            'promotion' => $this->serializePromotion($promotion->fresh()->load(['item', 'marketplaceCategory', 'brand'])),
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $restaurant = $this->resolveMarketplaceRestaurantForUser($request->user());

        if (!$restaurant) {
            return $this->retailOnly();
        }

        $promotion = MarketplacePromotion::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($id)
            ->first();

        if (!$promotion) {
            return response()->json([
                'success' => false,
                'message' => 'Promotion not found.',
            ], 404);
        }

        $promotion->delete();

        return response()->json([
            'success' => true,
            'message' => 'Promotion deleted successfully.',
        ]);
    }

    private function validatePromotion(Request $request): array
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'type' => ['required', Rule::in(MarketplacePromotion::TYPES)],
            'value' => ['required', 'numeric', 'min:0.01', 'max:100000'],
            'applies_to' => ['required', Rule::in(MarketplacePromotion::APPLIES_TO)],
            'item_id' => ['nullable', 'integer'],
            'marketplace_category_id' => ['nullable', 'integer'],
            'brand_id' => ['nullable', 'integer'],
            'starts_at' => ['required', 'date'],
            'ends_at' => ['required', 'date', 'after_or_equal:starts_at'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:100000'],
        ]);

        if ($validated['type'] === 'percentage' && (float) $validated['value'] > 100) {
            throw ValidationException::withMessages([
                'value' => ['Percentage discounts cannot exceed 100%.'],
            ]);
        }

        return $validated;
    }

    private function resolveTargets(array $validated, int $restaurantId): array
    {
        $appliesTo = $validated['applies_to'];

        if ($appliesTo === 'all') {
            return [null, null, null];
        }

        if ($appliesTo === 'item') {
            $itemId = (int) ($validated['item_id'] ?? 0);
            $exists = $itemId > 0 && Item::query()
                ->where('restaurant_id', $restaurantId)
                ->whereKey($itemId)
                ->exists();

            if (!$exists) {
                throw ValidationException::withMessages([
                    'item_id' => ['Choose a valid item for this promotion.'],
                ]);
            }

            return [$itemId, null, null];
        }

        if ($appliesTo === 'category') {
            $categoryId = (int) ($validated['marketplace_category_id'] ?? 0);
            $exists = $categoryId > 0 && MarketplaceCategory::query()
                ->whereKey($categoryId)
                ->where(function ($query) use ($restaurantId) {
                    $query->where('is_global', true)
                        ->orWhere('restaurant_id', $restaurantId);
                })
                ->exists();

            if (!$exists) {
                throw ValidationException::withMessages([
                    'marketplace_category_id' => ['Choose a valid marketplace category for this promotion.'],
                ]);
            }

            return [null, $categoryId, null];
        }

        $brandId = (int) ($validated['brand_id'] ?? 0);
        $exists = $brandId > 0 && Brand::query()
            ->where('restaurant_id', $restaurantId)
            ->whereKey($brandId)
            ->exists();

        if (!$exists) {
            throw ValidationException::withMessages([
                'brand_id' => ['Choose a valid brand for this promotion.'],
            ]);
        }

        return [null, null, $brandId];
    }

    private function serializePromotion(MarketplacePromotion $promotion): array
    {
        return [
            'id' => $promotion->id,
            'restaurant_id' => $promotion->restaurant_id,
            'title' => $promotion->title,
            'type' => $promotion->type,
            'value' => (float) $promotion->value,
            'applies_to' => $promotion->applies_to,
            'item_id' => $promotion->item_id,
            'item_name' => $promotion->item?->name,
            'marketplace_category_id' => $promotion->marketplace_category_id,
            'marketplace_category_name' => $promotion->marketplaceCategory?->name,
            'brand_id' => $promotion->brand_id,
            'brand_name' => $promotion->brand?->name,
            'starts_at' => $promotion->starts_at?->toIso8601String(),
            'ends_at' => $promotion->ends_at?->toIso8601String(),
            'is_active' => (bool) $promotion->is_active,
            'sort_order' => (int) ($promotion->sort_order ?? 0),
            'created_at' => $promotion->created_at,
            'updated_at' => $promotion->updated_at,
        ];
    }

    private function retailOnly(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => 'Marketplace promotions are only available for grocery/store businesses.',
        ], 403);
    }

    private function normalizeBusinessMode(mixed $value): string
    {
        $normalized = strtolower(trim((string) ($value ?? '')));

        if (in_array($normalized, ['food', 'restaurant'], true)) {
            return 'restaurant';
        }

        if (in_array($normalized, ['grocery', 'store', 'hybrid'], true)) {
            return $normalized;
        }

        return 'restaurant';
    }

    private function resolveMarketplaceRestaurantForUser(mixed $user): ?Restaurant
    {
        $restaurantId = $this->resolveRestaurantIdForUser($user);

        if (!$restaurantId) {
            return null;
        }

        $restaurant = Restaurant::query()->find($restaurantId);
        if (!$restaurant) {
            return null;
        }

        return $this->normalizeBusinessMode($restaurant->business_mode ?? null) === 'restaurant'
            ? null
            : $restaurant;
    }
}
