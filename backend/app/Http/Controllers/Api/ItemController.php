<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Brand;
use App\Services\PlanEnforcement;
use Illuminate\Http\Request;
use App\Models\Item;
use App\Models\Category;
use App\Models\MarketplaceCategory;
use App\Models\Restaurant;
use App\Support\PublicMediaStorage;
use App\Support\ResolvesCurrency;
use App\Support\ResolvesRestaurantContext;

class ItemController extends Controller
{
    use ResolvesCurrency, ResolvesRestaurantContext;

    public function index(Request $request)
    {
        $restaurantId = $this->resolveRestaurantIdFromRequest($request);
        if (! $restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context not found',
            ], 403);
        }

        $items = Item::with(['category', 'brand', 'marketplaceCategory'])
            ->withCount('optionGroups')
            ->where('restaurant_id', $restaurantId)
            ->latest()
            ->get();

        return response()->json([
            'success' => true,
            'currency' => $this->resolveRestaurantCurrencyCode((int) $restaurantId),
            'items' => $items,
        ]);
    }

    public function store(Request $request)
    {
        $restaurantId = $this->resolveRestaurantIdFromRequest($request);
        if (! $restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context not found',
            ], 403);
        }

        $restaurant = Restaurant::query()
            ->with('activeSubscription.plan')
            ->find($restaurantId);

        $limitResponse = PlanEnforcement::ensureWithinLimit(
            $restaurant,
            'max_items',
            Item::query()->where('restaurant_id', $restaurantId)->count(),
            'Upgrade your plan to add more items.'
        );
        if ($limitResponse) {
            return $limitResponse;
        }

        $mode = $this->resolveBusinessMode($restaurant);

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'price' => 'required|numeric|min:0',
            'category_id' => 'required|integer',
            'barcode' => 'nullable|string|max:64',
            'description' => 'nullable|string',
            'image' => 'nullable|string|max:2048',
            'file' => 'nullable|file|mimes:jpg,jpeg,png,webp,gif|max:4096',
            'brand_id' => 'nullable|integer',
            'marketplace_category_id' => 'nullable|integer',
            'is_available' => 'nullable|boolean',
            // Hybrid restaurants must declare which kind of item this is.
            // Single-mode restaurants get a sensible default automatically.
            'item_kind' => $mode === 'hybrid'
                ? 'required|string|in:food,retail'
                : 'nullable|string|in:food,retail',
        ]);

        $cleanName = $this->normalizeItemName($validated['name']);

        if ($cleanName === '') {
            return response()->json([
                'success' => false,
                'message' => 'Item name is required',
            ], 422);
        }

        $category = $this->findRestaurantCategory(
            $restaurantId,
            (int) $validated['category_id']
        );

        if (!$category) {
            return response()->json([
                'success' => false,
                'message' => 'Selected category is invalid for this restaurant',
            ], 422);
        }

        $supportsMarketplaceCategories = $this->supportsMarketplaceCategories($restaurant);

        $brand = $this->findRestaurantBrand(
            $restaurantId,
            isset($validated['brand_id']) ? (int) $validated['brand_id'] : null
        );

        if (
            array_key_exists('brand_id', $validated)
            && $validated['brand_id'] !== null
            && !$brand
        ) {
            return response()->json([
                'success' => false,
                'message' => 'Selected brand is invalid for this restaurant',
            ], 422);
        }

        $marketplaceCategory = $supportsMarketplaceCategories
            ? $this->findAccessibleMarketplaceCategory(
                $restaurantId,
                isset($validated['marketplace_category_id']) ? (int) $validated['marketplace_category_id'] : null
            )
            : null;

        if (
            $supportsMarketplaceCategories
            && array_key_exists('marketplace_category_id', $validated)
            && $validated['marketplace_category_id'] !== null
            && !$marketplaceCategory
        ) {
            return response()->json([
                'success' => false,
                'message' => 'Selected marketplace category is invalid.',
            ], 422);
        }

        $imagePath = null;

        if ($request->hasFile('file')) {
            $imagePath = app(PublicMediaStorage::class)->store($request->file('file'), 'items');
        } elseif (!empty($validated['image'])) {
            $imagePath = app(PublicMediaStorage::class)->normalizeForDatabase($validated['image']);
        }

        $barcode = $this->normalizeBarcode($validated['barcode'] ?? null);

        $itemKind = $this->resolveItemKind($validated['item_kind'] ?? null, $mode);

        $item = Item::create([
            'restaurant_id' => $restaurantId,
            'category_id' => $category->id,
            'brand_id' => $brand?->id,
            'marketplace_category_id' => $marketplaceCategory?->id,
            'item_kind' => $itemKind,
            'name' => $cleanName,
            'barcode' => $barcode,
            'description' => $validated['description'] ?? null,
            'price' => $validated['price'],
            'image' => $imagePath,
            'is_available' => (bool) ($validated['is_available'] ?? true),
        ]);

        $item->load(['category', 'brand', 'marketplaceCategory']);

        return response()->json([
            'success' => true,
            'message' => 'Item created successfully',
            'currency' => $this->resolveRestaurantCurrencyCode((int) $restaurantId),
            'item' => $item,
        ], 201);
    }

    public function update(Request $request, $id)
    {
        $restaurantId = $this->resolveRestaurantIdFromRequest($request);
        if (! $restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context not found',
            ], 403);
        }

        $item = Item::where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->first();

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Item not found',
            ], 404);
        }

        $restaurant = Restaurant::query()->find($restaurantId);
        $mode = $this->resolveBusinessMode($restaurant);

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'price' => 'required|numeric|min:0',
            'category_id' => 'required|integer',
            'barcode' => 'nullable|string|max:64',
            'description' => 'nullable|string',
            'image' => 'nullable|string|max:2048',
            'file' => 'nullable|file|mimes:jpg,jpeg,png,webp,gif|max:4096',
            'brand_id' => 'nullable|integer',
            'marketplace_category_id' => 'nullable|integer',
            'is_available' => 'nullable|boolean',
            // Hybrid restaurants must declare which kind of item this is.
            // Single-mode restaurants get a sensible default automatically.
            'item_kind' => $mode === 'hybrid'
                ? 'required|string|in:food,retail'
                : 'nullable|string|in:food,retail',
        ]);

        $cleanName = $this->normalizeItemName($validated['name']);

        if ($cleanName === '') {
            return response()->json([
                'success' => false,
                'message' => 'Item name is required',
            ], 422);
        }

        $category = $this->findRestaurantCategory(
            $restaurantId,
            (int) $validated['category_id']
        );

        if (!$category) {
            return response()->json([
                'success' => false,
                'message' => 'Selected category is invalid for this restaurant',
            ], 422);
        }

        $supportsMarketplaceCategories = $this->supportsMarketplaceCategories($restaurant);

        $brand = $this->findRestaurantBrand(
            $restaurantId,
            isset($validated['brand_id']) ? (int) $validated['brand_id'] : null
        );

        if (
            array_key_exists('brand_id', $validated)
            && $validated['brand_id'] !== null
            && !$brand
        ) {
            return response()->json([
                'success' => false,
                'message' => 'Selected brand is invalid for this restaurant',
            ], 422);
        }

        $marketplaceCategory = $supportsMarketplaceCategories
            ? $this->findAccessibleMarketplaceCategory(
                $restaurantId,
                isset($validated['marketplace_category_id']) ? (int) $validated['marketplace_category_id'] : null
            )
            : null;

        if (
            $supportsMarketplaceCategories
            && array_key_exists('marketplace_category_id', $validated)
            && $validated['marketplace_category_id'] !== null
            && !$marketplaceCategory
        ) {
            return response()->json([
                'success' => false,
                'message' => 'Selected marketplace category is invalid.',
            ], 422);
        }

        $barcode = array_key_exists('barcode', $validated)
            ? $this->normalizeBarcode($validated['barcode'] ?? null)
            : $item->barcode;

        $imagePath = $item->image;

        if ($request->hasFile('file')) {
            app(PublicMediaStorage::class)->delete($item->image);
            $imagePath = app(PublicMediaStorage::class)->store($request->file('file'), 'items');
        } elseif (array_key_exists('image', $validated)) {
            $imagePath = !empty($validated['image'])
                ? app(PublicMediaStorage::class)->normalizeForDatabase($validated['image'])
                : null;
        }

        // If item_kind was sent in the request, resolve it with mode-aware
        // defaults. If omitted (legacy client), keep the item's existing
        // value so an update call never silently changes a classified item.
        $itemKind = array_key_exists('item_kind', $validated)
            ? $this->resolveItemKind($validated['item_kind'], $mode)
            : ($item->item_kind ?? $this->resolveItemKind(null, $mode));

        $item->update([
            'category_id' => $category->id,
            'brand_id' => array_key_exists('brand_id', $validated) ? $brand?->id : $item->brand_id,
            'marketplace_category_id' => array_key_exists('marketplace_category_id', $validated)
                ? $marketplaceCategory?->id
                : $item->marketplace_category_id,
            'item_kind' => $itemKind,
            'name' => $cleanName,
            'barcode' => $barcode,
            'description' => $validated['description'] ?? null,
            'price' => $validated['price'],
            'image' => $imagePath,
            'is_available' => (bool) ($validated['is_available'] ?? true),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Item updated successfully',
            'currency' => $this->resolveRestaurantCurrencyCode((int) $restaurantId),
            'item' => $item->load(['category', 'brand', 'marketplaceCategory']),
        ]);
    }

    public function destroy(Request $request, $id)
    {
        $restaurantId = $this->resolveRestaurantIdFromRequest($request);
        if (! $restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context not found',
            ], 403);
        }

        $item = Item::where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->first();

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Item not found',
            ], 404);
        }

        app(PublicMediaStorage::class)->delete($item->image);

        $item->delete();

        return response()->json([
            'success' => true,
            'message' => 'Item deleted successfully',
            'currency' => $this->resolveRestaurantCurrencyCode((int) $restaurantId),
        ]);
    }

    private function findRestaurantCategory(int $restaurantId, int $categoryId): ?Category
    {
        return Category::where('restaurant_id', $restaurantId)
            ->where('id', $categoryId)
            ->first();
    }

    private function findRestaurantBrand(int $restaurantId, ?int $brandId): ?Brand
    {
        if (!$brandId || $brandId <= 0) {
            return null;
        }

        return Brand::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $brandId)
            ->first();
    }

    private function findAccessibleMarketplaceCategory(int $restaurantId, ?int $marketplaceCategoryId): ?MarketplaceCategory
    {
        if (!$marketplaceCategoryId || $marketplaceCategoryId <= 0) {
            return null;
        }

        return MarketplaceCategory::query()
            ->where('id', $marketplaceCategoryId)
            ->where(function ($query) use ($restaurantId) {
                $query->where('is_global', true)
                    ->orWhere('restaurant_id', $restaurantId);
            })
            ->first();
    }

    private function normalizeItemName(string $name): string
    {
        $name = trim($name);
        $name = preg_replace('/\s+/u', ' ', $name);

        return $name ?? '';
    }

    private function normalizeBarcode(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $b = trim($value);

        return $b === '' ? null : $b;
    }

    private function resolveRestaurantIdFromRequest(Request $request): ?int
    {
        return $this->resolveRestaurantIdForUser($request->user());
    }

    private function supportsMarketplaceCategories(?Restaurant $restaurant): bool
    {
        $mode = strtolower(trim((string) ($restaurant?->business_mode ?? 'restaurant')));

        if ($mode === 'food' || $mode === 'dining' || $mode === '') {
            $mode = 'restaurant';
        }

        return in_array($mode, ['grocery', 'store', 'hybrid'], true);
    }

    /**
     * Normalize the restaurant's business_mode to one of:
     * restaurant | grocery | store | hybrid
     *
     * All legacy/unknown values collapse to 'restaurant'.
     */
    private function resolveBusinessMode(?Restaurant $restaurant): string
    {
        $mode = strtolower(trim((string) ($restaurant?->business_mode ?? '')));

        return in_array($mode, ['grocery', 'store', 'hybrid'], true)
            ? $mode
            : 'restaurant';
    }

    /**
     * Resolve which item_kind to persist.
     *
     * Priority:
     *   1. Explicit valid value from the request ($submitted).
     *   2. Mode-driven default:
     *      - grocery | store  → retail
     *      - everything else  → food
     */
    private function resolveItemKind(?string $submitted, string $mode): string
    {
        if ($submitted !== null && in_array($submitted, Item::KINDS, true)) {
            return $submitted;
        }

        return match ($mode) {
            'grocery', 'store' => Item::KIND_RETAIL,
            default            => Item::KIND_FOOD,
        };
    }

}
