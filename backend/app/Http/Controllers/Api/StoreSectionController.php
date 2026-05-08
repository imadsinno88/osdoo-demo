<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Item;
use App\Models\MarketplaceCategory;
use App\Models\Restaurant;
use App\Models\StoreSection;
use App\Services\PlanEnforcement;
use App\Services\PromotionResolver;
use App\Support\ResolvesRestaurantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Collection;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class StoreSectionController extends Controller
{
    use ResolvesRestaurantContext;

    // -------------------------------------------------------------------------
    // Public endpoint
    // -------------------------------------------------------------------------

    public function publicIndex(string $slug): JsonResponse
    {
        $restaurant = Restaurant::query()
            ->where('slug', $slug)
            ->where('is_active', true)
            ->first();

        if (!$restaurant || !$restaurant->isApproved()) {
            return response()->json(['success' => false, 'message' => 'Shop not found.'], 404);
        }

        $mode = $this->normalizeBusinessMode($restaurant->business_mode ?? null);
        if ($mode === 'restaurant') {
            return response()->json(['success' => true, 'sections' => []]);
        }

        $sections = StoreSection::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->with(['marketplaceCategory', 'manualItems'])
            ->get();

        if ($sections->isEmpty()) {
            return response()->json(['success' => true, 'sections' => []]);
        }

        $allItems = Item::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('is_available', true)
            ->orderBy('id', 'desc')
            ->get();

        $serialized = $sections->map(function (StoreSection $section) use ($allItems) {
            return $this->serializePublicSection($section, $allItems);
        })->values();

        return response()->json(['success' => true, 'sections' => $serialized]);
    }

    // -------------------------------------------------------------------------
    // Owner CRUD
    // -------------------------------------------------------------------------

    public function index(Request $request): JsonResponse
    {
        $restaurant = $this->resolveRetailRestaurant($request->user());
        if (!$restaurant) {
            return $this->retailOnly();
        }

        $sections = StoreSection::query()
            ->where('restaurant_id', $restaurant->id)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->with(['marketplaceCategory', 'manualItems'])
            ->get();

        $allItems = Item::query()
            ->where('restaurant_id', $restaurant->id)
            ->orderBy('id', 'desc')
            ->get();

        return response()->json([
            'success' => true,
            'sections' => $sections->map(fn (StoreSection $s) => $this->serializeSection($s, $allItems))->values(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $restaurant = $this->resolveRetailRestaurant($request->user());
        if (!$restaurant) {
            return $this->retailOnly();
        }

        if ($limitResponse = PlanEnforcement::ensureWithinLimit(
            $restaurant,
            'max_store_sections',
            StoreSection::query()->where('restaurant_id', $restaurant->id)->count(),
            'Your plan limit for homepage sections has been reached.'
        )) {
            return $limitResponse;
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'type' => ['required', Rule::in(array_merge(StoreSection::PUBLIC_TYPES, StoreSection::STORAGE_TYPES))],
            'source_type' => ['nullable', Rule::in(StoreSection::SOURCE_TYPES)],
            'marketplace_category_id' => ['nullable', 'integer'],
            'item_ids' => ['nullable', 'array'],
            'item_ids.*' => ['integer', 'distinct'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:100000'],
            'items_limit' => ['nullable', 'integer', 'min:1', 'max:200'],
            'layout' => ['nullable', Rule::in(StoreSection::LAYOUTS)],
        ]);

        $sourceType = StoreSection::inferSourceType(
            $validated['type'] ?? null,
            $validated['source_type'] ?? null
        );
        $marketplaceCategoryId = $this->resolveMarketplaceCategoryId(
            $validated['marketplace_category_id'] ?? null,
            $restaurant->id
        );
        if ($sourceType === 'category' && !$marketplaceCategoryId) {
            return response()->json([
                'success' => false,
                'message' => 'Choose a marketplace category for category-based sections.',
                'errors' => ['marketplace_category_id' => ['Choose a marketplace category for category-based sections.']],
            ], 422);
        }

        $itemIds = $this->resolveItemIds($validated['item_ids'] ?? [], $restaurant->id);

        $section = StoreSection::query()->create([
            'restaurant_id' => $restaurant->id,
            'title' => trim($validated['title']),
            'subtitle' => $this->normalizeNullableString($validated['subtitle'] ?? null),
            'type' => StoreSection::toStorageType($validated['type']),
            'source_type' => $sourceType,
            'marketplace_category_id' => $marketplaceCategoryId,
            'is_active' => (bool) ($validated['is_active'] ?? true),
            'sort_order' => (int) ($validated['sort_order'] ?? 0),
            'items_limit' => isset($validated['items_limit']) ? (int) $validated['items_limit'] : null,
            'layout' => $validated['layout'] ?? 'horizontal',
        ]);
        $this->syncManualItems($section, $itemIds);

        return response()->json([
            'success' => true,
            'message' => 'Section created.',
            'section' => $this->serializeSectionForRestaurant(
                $section->load(['marketplaceCategory', 'manualItems']),
                $restaurant->id
            ),
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $restaurant = $this->resolveRetailRestaurant($request->user());
        if (!$restaurant) {
            return $this->retailOnly();
        }

        $section = StoreSection::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($id)
            ->first();

        if (!$section) {
            return response()->json(['success' => false, 'message' => 'Section not found.'], 404);
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'type' => ['required', Rule::in(array_merge(StoreSection::PUBLIC_TYPES, StoreSection::STORAGE_TYPES))],
            'source_type' => ['nullable', Rule::in(StoreSection::SOURCE_TYPES)],
            'marketplace_category_id' => ['nullable', 'integer'],
            'item_ids' => ['nullable', 'array'],
            'item_ids.*' => ['integer', 'distinct'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:100000'],
            'items_limit' => ['nullable', 'integer', 'min:1', 'max:200'],
            'layout' => ['nullable', Rule::in(StoreSection::LAYOUTS)],
        ]);

        $sourceType = StoreSection::inferSourceType(
            $validated['type'] ?? null,
            $validated['source_type'] ?? null
        );
        $marketplaceCategoryId = $this->resolveMarketplaceCategoryId(
            $validated['marketplace_category_id'] ?? null,
            $restaurant->id
        );
        if ($sourceType === 'category' && !$marketplaceCategoryId) {
            return response()->json([
                'success' => false,
                'message' => 'Choose a marketplace category for category-based sections.',
                'errors' => ['marketplace_category_id' => ['Choose a marketplace category for category-based sections.']],
            ], 422);
        }

        $itemIds = $this->resolveItemIds($validated['item_ids'] ?? [], $restaurant->id);

        $section->update([
            'title' => trim($validated['title']),
            'subtitle' => $this->normalizeNullableString($validated['subtitle'] ?? null),
            'type' => StoreSection::toStorageType($validated['type']),
            'source_type' => $sourceType,
            'marketplace_category_id' => $marketplaceCategoryId,
            'is_active' => (bool) ($validated['is_active'] ?? $section->is_active),
            'sort_order' => (int) ($validated['sort_order'] ?? $section->sort_order),
            'items_limit' => isset($validated['items_limit']) ? (int) $validated['items_limit'] : null,
            'layout' => $validated['layout'] ?? $section->layout,
        ]);
        $this->syncManualItems($section, $itemIds);

        return response()->json([
            'success' => true,
            'message' => 'Section updated.',
            'section' => $this->serializeSectionForRestaurant(
                $section->fresh()->load(['marketplaceCategory', 'manualItems']),
                $restaurant->id
            ),
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $restaurant = $this->resolveRetailRestaurant($request->user());
        if (!$restaurant) {
            return $this->retailOnly();
        }

        $section = StoreSection::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereKey($id)
            ->first();

        if (!$section) {
            return response()->json(['success' => false, 'message' => 'Section not found.'], 404);
        }

        $section->delete();

        return response()->json(['success' => true, 'message' => 'Section deleted.']);
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    private function serializeSection(StoreSection $section, ?Collection $allItems = null): array
    {
        $previewItems = $allItems
            ? $this->resolveSectionItems($section, $allItems)->take(6)
            : $section->manualItems->take(6);
        $pricingByItemId = $this->resolvePricingMap($previewItems, (int) $section->restaurant_id);

        return [
            'id' => $section->id,
            'restaurant_id' => $section->restaurant_id,
            'title' => $section->title,
            'subtitle' => $section->subtitle,
            'type' => StoreSection::toPublicType($section->type),
            'source_type' => StoreSection::inferSourceType($section->type, $section->source_type),
            'marketplace_category_id' => $section->marketplace_category_id,
            'marketplace_category_name' => $section->marketplaceCategory?->name,
            'is_active' => (bool) $section->is_active,
            'sort_order' => (int) $section->sort_order,
            'items_limit' => $section->items_limit,
            'layout' => $section->layout,
            'item_ids' => $section->manualItems->pluck('id')->values(),
            'preview_items' => $previewItems
                ->map(fn (Item $item) => $this->serializeItem($item, $pricingByItemId->get((int) $item->id, [])))
                ->values(),
            'created_at' => $section->created_at,
            'updated_at' => $section->updated_at,
        ];
    }

    private function serializePublicSection(StoreSection $section, Collection $allItems): array
    {
        $items = $this->resolveSectionItems($section, $allItems);
        $pricingByItemId = $this->resolvePricingMap($items, (int) $section->restaurant_id);

        return [
            'id' => $section->id,
            'title' => $section->title,
            'subtitle' => $section->subtitle,
            'type' => StoreSection::toPublicType($section->type),
            'source_type' => StoreSection::inferSourceType($section->type, $section->source_type),
            'marketplace_category_id' => $section->marketplace_category_id,
            'layout' => $section->layout,
            'items' => $items
                ->map(fn (Item $item) => $this->serializeItem($item, $pricingByItemId->get((int) $item->id, [])))
                ->values(),
        ];
    }

    private function resolveSectionItems(StoreSection $section, Collection $allItems): Collection
    {
        $limit = $section->items_limit ?? 20;
        $sourceType = StoreSection::inferSourceType($section->type, $section->source_type);

        if ($sourceType === 'manual') {
            $manualIds = $section->manualItems
                ->pluck('id')
                ->map(fn ($id) => (int) $id)
                ->all();

            if (empty($manualIds)) {
                return collect();
            }

            return $allItems
                ->filter(fn (Item $item) => in_array((int) $item->id, $manualIds, true))
                ->sortBy(fn (Item $item) => array_search((int) $item->id, $manualIds, true))
                ->take($limit)
                ->values();
        }

        if ($sourceType === 'category' && $section->marketplace_category_id) {
            $categoryIds = $this->collectDescendantIds($section->marketplace_category_id);
            return $allItems
                ->filter(fn (Item $item) => in_array($item->marketplace_category_id, $categoryIds, true))
                ->take($limit)
                ->values();
        }

        if ($section->marketplace_category_id) {
            $categoryIds = $this->collectDescendantIds($section->marketplace_category_id);
            $scoped = $allItems
                ->filter(fn (Item $item) => in_array($item->marketplace_category_id, $categoryIds, true))
                ->take($limit)
                ->values();
            if ($scoped->isNotEmpty()) {
                return $scoped;
            }
        }

        return $allItems->take($limit);
    }

    private function collectDescendantIds(int $rootId): array
    {
        $ids = [$rootId];
        $children = MarketplaceCategory::query()
            ->where('parent_id', $rootId)
            ->pluck('id')
            ->all();

        foreach ($children as $childId) {
            $ids = array_merge($ids, $this->collectDescendantIds((int) $childId));
        }

        return $ids;
    }

    private function resolveMarketplaceCategoryId(mixed $id, int $restaurantId): ?int
    {
        if (!$id) {
            return null;
        }

        $exists = MarketplaceCategory::query()
            ->whereKey($id)
            ->where(function ($q) use ($restaurantId) {
                $q->whereNull('restaurant_id')->orWhere('restaurant_id', $restaurantId);
            })
            ->exists();

        return $exists ? (int) $id : null;
    }

    private function resolveItemIds(array $itemIds, int $restaurantId): array
    {
        $ids = collect($itemIds)
            ->filter(fn ($id) => is_numeric($id))
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->values();

        if ($ids->isEmpty()) {
            return [];
        }

        return Item::query()
            ->where('restaurant_id', $restaurantId)
            ->whereIn('id', $ids)
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();
    }

    private function syncManualItems(StoreSection $section, array $itemIds): void
    {
        $sync = [];
        foreach (array_values($itemIds) as $index => $itemId) {
            $sync[(int) $itemId] = ['sort_order' => $index];
        }

        $section->manualItems()->sync($sync);
    }

    private function resolveRetailRestaurant(mixed $user): ?Restaurant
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

    private function retailOnly(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => 'Store sections are only available for grocery/store businesses.',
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

    private function resolveImageUrl(?string $image): ?string
    {
        $image = trim((string) $image);
        if ($image === '') {
            return null;
        }
        if (preg_match('#^/(https?://.+)$#', $image, $m)) {
            $image = $m[1];
        }
        if (preg_match('/^https?:\/\//i', $image)) {
            $path = parse_url($image, PHP_URL_PATH);
            if (is_string($path) && preg_match('#^/storage/(.+)$#', $path, $matches)) {
                return '/storage/' . ltrim($matches[1], '/');
            }

            return $image;
        }
        $path = ltrim($image, '/');
        if (str_starts_with($path, 'storage/')) {
            return '/' . $path;
        }

        return '/storage/' . $path;
    }

    private function normalizeNullableString(mixed $value): ?string
    {
        $text = trim((string) ($value ?? ''));
        return $text === '' ? null : $text;
    }

    private function serializeSectionForRestaurant(StoreSection $section, int $restaurantId): array
    {
        $allItems = Item::query()
            ->where('restaurant_id', $restaurantId)
            ->orderBy('id', 'desc')
            ->get();

        return $this->serializeSection($section, $allItems);
    }

    private function resolvePricingMap(Collection $items, int $restaurantId): Collection
    {
        if ($items->isEmpty() || $restaurantId <= 0) {
            return collect();
        }

        return app(PromotionResolver::class)->resolvePricingForItems($items, $restaurantId);
    }

    private function serializeItem(Item $item, array $pricing = []): array
    {
        $price = round((float) ($item->price ?? 0), 2);

        return [
            'id' => $item->id,
            'category_id' => $item->category_id,
            'marketplace_category_id' => $item->marketplace_category_id,
            'brand_id' => $item->brand_id,
            'name' => $item->name,
            'description' => $item->description ?? '',
            'price' => $price,
            'image' => $this->resolveImageUrl($item->image),
            'is_available' => (bool) ($item->is_available ?? false),
            'original_price' => $pricing['original_price'] ?? $price,
            'final_price' => $pricing['final_price'] ?? $price,
            'discount_value' => $pricing['discount_value'] ?? 0.0,
            'discount_price' => $pricing['discount_price'] ?? null,
            'discount_label' => $pricing['discount_label'] ?? null,
            'is_on_sale' => (bool) ($pricing['is_on_sale'] ?? false),
        ];
    }
}
