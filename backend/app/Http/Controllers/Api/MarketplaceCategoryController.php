<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\MarketplaceCategory;
use App\Models\MarketplaceCategoryOverride;
use App\Models\Restaurant;
use App\Services\PlanEnforcement;
use App\Support\PublicMediaStorage;
use App\Support\ResolvesRestaurantContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class MarketplaceCategoryController extends Controller
{
    use ResolvesRestaurantContext;

    public function publicIndex(string $slug): JsonResponse
    {
        $restaurant = Restaurant::query()
            ->where('slug', $slug)
            ->where('is_active', true)
            ->first();

        if (!$restaurant || !$restaurant->isApproved()) {
            return response()->json([
                'success' => false,
                'message' => 'Shop not found.',
            ], 404);
        }

        if ($this->normalizeBusinessMode($restaurant->business_mode ?? null) === 'restaurant') {
            return response()->json([
                'success' => true,
                'categories' => [],
                'flat_categories' => [],
            ]);
        }

        $roots = $this->availableCategoryRoots((int) $restaurant->id, true);

        return response()->json([
            'success' => true,
            'categories' => $this->serializeTreeCollection($roots),
            'flat_categories' => $this->flattenSerializedTree($this->serializeTreeCollection($roots)),
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $restaurant = $this->resolveMarketplaceRestaurantForUser($request->user());

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Marketplace category management is unavailable for this account.',
            ], 403);
        }

        $roots = $this->availableCategoryRoots((int) $restaurant->id, false);

        return response()->json([
            'success' => true,
            'categories' => $this->serializeTreeCollection($roots),
            'flat_categories' => $this->flattenSerializedTree($this->serializeTreeCollection($roots)),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $restaurant = $this->resolveMarketplaceRestaurantForUser($request->user());

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Marketplace category management is unavailable for this account.',
            ], 403);
        }

        $restaurantId = (int) $restaurant->id;

        if ($limitResponse = PlanEnforcement::ensureWithinLimit(
            $restaurant,
            'max_marketplace_categories',
            MarketplaceCategory::query()
                ->where('restaurant_id', $restaurantId)
                ->where('is_global', false)
                ->count(),
            'Your plan limit for marketplace categories has been reached.'
        )) {
            return $limitResponse;
        }

        $request->merge([
            'name' => $this->normalizeName((string) $request->input('name')),
        ]);

        $validated = $request->validate([
            'parent_id' => ['nullable', 'integer'],
            'name' => ['required', 'string', 'max:255'],
            'image' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'remove_image' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:100000'],
        ]);

        $parent = $this->resolveScopedParent($validated['parent_id'] ?? null, $restaurantId);
        if (($validated['parent_id'] ?? null) !== null && !$parent) {
            return response()->json([
                'success' => false,
                'message' => 'Selected parent category is invalid.',
            ], 422);
        }

        $category = MarketplaceCategory::query()->create([
            'restaurant_id' => $restaurantId,
            'is_global' => false,
            'parent_id' => $parent?->id,
            'name' => $validated['name'],
            'slug' => $this->buildUniqueSlug($validated['name']),
            'image_path' => $this->storeUploadedImage($request),
            'is_active' => (bool) ($validated['is_active'] ?? true),
            'sort_order' => (int) ($validated['sort_order'] ?? 0),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Marketplace category created successfully.',
            'category' => $this->serializeSingleCategory(
                $this->loadScopedChildren(
                    MarketplaceCategory::query()
                        ->whereKey($category->id)
                        ->withCount('items')
                        ->get(),
                    $restaurantId,
                    false,
                    false
                )->first()
            ),
        ], 201);
    }

    public function adminIndex(): JsonResponse
    {
        $roots = $this->globalCategoryRoots(false);

        return response()->json([
            'success' => true,
            'categories' => $this->serializeTreeCollection($roots),
            'flat_categories' => $this->flattenSerializedTree($this->serializeTreeCollection($roots)),
        ]);
    }

    public function adminStore(Request $request): JsonResponse
    {
        $request->merge([
            'name' => $this->normalizeName((string) $request->input('name')),
        ]);

        $validated = $request->validate([
            'parent_id' => ['nullable', 'integer'],
            'name' => ['required', 'string', 'max:255'],
            'image' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'remove_image' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:100000'],
        ]);

        $parent = $this->resolveGlobalParent($validated['parent_id'] ?? null);
        if (($validated['parent_id'] ?? null) !== null && !$parent) {
            return response()->json([
                'success' => false,
                'message' => 'Selected parent category is invalid.',
            ], 422);
        }

        $category = MarketplaceCategory::query()->create([
            'restaurant_id' => null,
            'is_global' => true,
            'parent_id' => $parent?->id,
            'name' => $validated['name'],
            'slug' => $this->buildUniqueSlug($validated['name']),
            'image_path' => $this->storeUploadedImage($request),
            'is_active' => (bool) ($validated['is_active'] ?? true),
            'sort_order' => (int) ($validated['sort_order'] ?? 0),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Marketplace category created successfully.',
            'category' => $this->serializeSingleCategory(
                $this->loadScopedChildren(
                    $this->withScopedItemCount(
                        MarketplaceCategory::query()->whereKey($category->id)
                    )->get(),
                    null,
                    false,
                    true
                )->first()
            ),
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $restaurant = $this->resolveMarketplaceRestaurantForUser($request->user());

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Marketplace category management is unavailable for this account.',
            ], 403);
        }

        $restaurantId = (int) $restaurant->id;

        if ($this->isGlobalCategoryId($id)) {
            return response()->json([
                'success' => false,
                'message' => 'You cannot modify global marketplace categories.',
            ], 403);
        }

        $category = $this->resolveManageableCategory($id, $restaurantId);
        if (!$category) {
            return response()->json([
                'success' => false,
                'message' => 'Marketplace category not found.',
            ], 404);
        }

        $request->merge([
            'name' => $this->normalizeName((string) $request->input('name')),
        ]);

        $validated = $request->validate([
            'parent_id' => ['nullable', 'integer'],
            'name' => ['required', 'string', 'max:255'],
            'image' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'remove_image' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:100000'],
        ]);

        $parentId = $validated['parent_id'] ?? null;
        $parent = $this->resolveScopedParent($parentId, $restaurantId, (bool) $category->is_global);
        if ($parentId !== null && !$parent) {
            return response()->json([
                'success' => false,
                'message' => 'Selected parent category is invalid.',
            ], 422);
        }

        if ($parent && $parent->id === $category->id) {
            return response()->json([
                'success' => false,
                'message' => 'A category cannot be its own parent.',
            ], 422);
        }

        if ($parent && $this->isDescendantOf($parent, $category)) {
            return response()->json([
                'success' => false,
                'message' => 'You cannot move a category under one of its descendants.',
            ], 422);
        }

        $category->update([
            'parent_id' => $parent?->id,
            'name' => $validated['name'],
            'slug' => $this->buildUniqueSlug($validated['name'], $category->id),
            'is_global' => (bool) $category->is_global,
            'is_active' => (bool) ($validated['is_active'] ?? $category->is_active),
            'sort_order' => (int) ($validated['sort_order'] ?? $category->sort_order ?? 0),
        ]);

        if ((bool) $category->is_global) {
            $this->syncCategoryOverrideImage($request, $category, $restaurantId);
        } else {
            $category->update([
                'image_path' => $this->syncCategoryImage($request, $category->image_path),
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Marketplace category updated successfully.',
            'category' => $this->serializeSingleCategory(
                $this->attachImageOverrides($this->loadScopedChildren(
                    MarketplaceCategory::query()
                        ->whereKey($category->id)
                        ->withCount('items')
                        ->get(),
                    $restaurantId,
                    false,
                    false
                ), $restaurantId)->first()
            ),
        ]);
    }

    public function adminUpdate(Request $request, int $id): JsonResponse
    {
        $category = MarketplaceCategory::query()
            ->where('is_global', true)
            ->whereKey($id)
            ->first();

        if (!$category) {
            return response()->json([
                'success' => false,
                'message' => 'Marketplace category not found.',
            ], 404);
        }

        $request->merge([
            'name' => $this->normalizeName((string) $request->input('name')),
        ]);

        $validated = $request->validate([
            'parent_id' => ['nullable', 'integer'],
            'name' => ['required', 'string', 'max:255'],
            'image' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'remove_image' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:100000'],
        ]);

        $parentId = $validated['parent_id'] ?? null;
        $parent = $this->resolveGlobalParent($parentId);
        if ($parentId !== null && !$parent) {
            return response()->json([
                'success' => false,
                'message' => 'Selected parent category is invalid.',
            ], 422);
        }

        if ($parent && $parent->id === $category->id) {
            return response()->json([
                'success' => false,
                'message' => 'A category cannot be its own parent.',
            ], 422);
        }

        if ($parent && $this->isDescendantOf($parent, $category)) {
            return response()->json([
                'success' => false,
                'message' => 'You cannot move a category under one of its descendants.',
            ], 422);
        }

        $category->update([
            'parent_id' => $parent?->id,
            'name' => $validated['name'],
            'slug' => $this->buildUniqueSlug($validated['name'], $category->id),
            'image_path' => $this->syncCategoryImage($request, $category->image_path),
            'is_global' => true,
            'is_active' => (bool) ($validated['is_active'] ?? $category->is_active),
            'sort_order' => (int) ($validated['sort_order'] ?? $category->sort_order ?? 0),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Marketplace category updated successfully.',
            'category' => $this->serializeSingleCategory(
                $this->loadScopedChildren(
                    $this->withScopedItemCount(
                        MarketplaceCategory::query()->whereKey($category->id)
                    )->get(),
                    null,
                    false,
                    true
                )->first()
            ),
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $restaurant = $this->resolveMarketplaceRestaurantForUser($request->user());

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Marketplace category management is unavailable for this account.',
            ], 403);
        }

        $restaurantId = (int) $restaurant->id;

        if ($this->isGlobalCategoryId($id)) {
            return response()->json([
                'success' => false,
                'message' => 'You cannot modify global marketplace categories.',
            ], 403);
        }

        $category = $this->resolveManageableCategory($id, $restaurantId);
        if (!$category) {
            return response()->json([
                'success' => false,
                'message' => 'Marketplace category not found.',
            ], 404);
        }

        if ($category->children()->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Delete child marketplace categories first.',
            ], 422);
        }

        if ($category->items()->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Cannot delete a marketplace category that is assigned to products.',
            ], 422);
        }

        $this->deleteStoredImage($category->image_path);
        $category->delete();

        return response()->json([
            'success' => true,
            'message' => 'Marketplace category deleted successfully.',
        ]);
    }

    public function adminDestroy(int $id): JsonResponse
    {
        $category = MarketplaceCategory::query()
            ->where('is_global', true)
            ->whereKey($id)
            ->first();

        if (!$category) {
            return response()->json([
                'success' => false,
                'message' => 'Marketplace category not found.',
            ], 404);
        }

        if ($category->children()->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Delete child marketplace categories first.',
            ], 422);
        }

        if ($category->items()->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Cannot delete a marketplace category that is assigned to products.',
            ], 422);
        }

        $this->deleteStoredImage($category->image_path);
        $category->delete();

        return response()->json([
            'success' => true,
            'message' => 'Marketplace category deleted successfully.',
        ]);
    }

    public function availableCategoryTree(?int $restaurantId = null): array
    {
        return $this->serializeTreeCollection(
            $this->availableCategoryRoots($restaurantId, true)
        );
    }

    private function availableCategoryRoots(?int $restaurantId, bool $activeOnly): Collection
    {
        $roots = $this->withScopedItemCount(MarketplaceCategory::query(), $restaurantId)
            ->whereNull('parent_id')
            ->when($activeOnly, fn ($query) => $query->where('is_active', true))
            ->where(function ($query) use ($restaurantId) {
                $query->where('is_global', true);

                if ($restaurantId) {
                    $query->orWhere('restaurant_id', $restaurantId);
                }
            })
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();

        return $this->attachImageOverrides(
            $this->loadScopedChildren($roots, $restaurantId, $activeOnly, false),
            $restaurantId
        );
    }

    private function globalCategoryRoots(bool $activeOnly): Collection
    {
        $roots = $this->withScopedItemCount(MarketplaceCategory::query())
            ->where('is_global', true)
            ->whereNull('parent_id')
            ->when($activeOnly, fn ($query) => $query->where('is_active', true))
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();

        return $this->attachImageOverrides(
            $this->loadScopedChildren($roots, null, $activeOnly, true),
            null
        );
    }

    private function serializeTreeCollection(Collection $categories, array $ancestorNames = []): array
    {
        return $categories
            ->map(fn (MarketplaceCategory $category) => $this->serializeSingleCategory($category, $ancestorNames))
            ->values()
            ->all();
    }

    private function serializeSingleCategory(MarketplaceCategory $category, array $ancestorNames = []): array
    {
        $pathNames = [...$ancestorNames, $category->name];
        $globalImagePath = $category->image_path;
        $override = $category->getRelationValue('activeImageOverride');
        $overrideImagePath = $override?->image_path;
        $effectiveImagePath = $overrideImagePath ?: $globalImagePath;

        return [
            'id' => $category->id,
            'restaurant_id' => $category->restaurant_id,
            'is_global' => (bool) ($category->is_global ?? false),
            'parent_id' => $category->parent_id,
            'name' => $category->name,
            'slug' => $category->slug,
            'image_path' => $effectiveImagePath,
            'image_url' => $this->resolveImageUrl($effectiveImagePath),
            'image' => $this->resolveImageUrl($effectiveImagePath),
            'global_image_path' => $globalImagePath,
            'global_image_url' => $this->resolveImageUrl($globalImagePath),
            'override_image_path' => $overrideImagePath,
            'override_image_url' => $this->resolveImageUrl($overrideImagePath),
            'uses_image_override' => (bool) $overrideImagePath,
            'is_active' => (bool) ($category->is_active ?? true),
            'sort_order' => (int) ($category->sort_order ?? 0),
            'items_count' => (int) ($category->items_count ?? 0),
            'depth' => count($ancestorNames),
            'path' => implode(' / ', $pathNames),
            'children' => $this->serializeTreeCollection(
                $category->childrenRecursive ?? collect(),
                $pathNames
            ),
            'created_at' => $category->created_at,
            'updated_at' => $category->updated_at,
        ];
    }

    private function flattenSerializedTree(array $categories): array
    {
        $flat = [];

        foreach ($categories as $category) {
            $flat[] = $category;

            $children = is_array($category['children'] ?? null)
                ? $category['children']
                : [];

            if ($children !== []) {
                $flat = [...$flat, ...$this->flattenSerializedTree($children)];
            }
        }

        return $flat;
    }

    private function normalizeName(string $name): string
    {
        $name = trim($name);
        $name = preg_replace('/\s+/u', ' ', $name);

        return $name ?? '';
    }

    private function resolveGlobalParent(?int $parentId): ?MarketplaceCategory
    {
        if (!$parentId || $parentId <= 0) {
            return null;
        }

        return MarketplaceCategory::query()
            ->where('is_global', true)
            ->whereKey($parentId)
            ->first();
    }

    private function resolveScopedParent(?int $parentId, int $restaurantId, bool $globalOnly = false): ?MarketplaceCategory
    {
        if (!$parentId || $parentId <= 0) {
            return null;
        }

        return MarketplaceCategory::query()
            ->whereKey($parentId)
            ->where(function ($query) use ($restaurantId, $globalOnly) {
                $query->where('is_global', true);

                if (!$globalOnly) {
                    $query->orWhere('restaurant_id', $restaurantId);
                }
            })
            ->first();
    }

    private function resolveManageableCategory(int $id, int $restaurantId): ?MarketplaceCategory
    {
        return MarketplaceCategory::query()
            ->where('restaurant_id', $restaurantId)
            ->whereKey($id)
            ->first();
    }

    private function isGlobalCategoryId(int $id): bool
    {
        return MarketplaceCategory::query()
            ->whereKey($id)
            ->where('is_global', true)
            ->exists();
    }

    private function loadScopedChildren(
        Collection $categories,
        ?int $restaurantId,
        bool $activeOnly,
        bool $globalOnly
    ): Collection {
        if ($categories->isEmpty()) {
            return $categories;
        }

        $children = $this->withScopedItemCount(MarketplaceCategory::query(), $restaurantId)
            ->whereIn('parent_id', $categories->pluck('id'))
            ->when($activeOnly, fn ($query) => $query->where('is_active', true))
            ->where(function ($query) use ($restaurantId, $globalOnly) {
                $query->where('is_global', true);

                if (!$globalOnly && $restaurantId) {
                    $query->orWhere('restaurant_id', $restaurantId);
                }
            })
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();

        $scopedChildren = $this->loadScopedChildren($children, $restaurantId, $activeOnly, $globalOnly);
        $childrenByParent = $scopedChildren->groupBy('parent_id');

        $categories->each(function (MarketplaceCategory $category) use ($childrenByParent) {
            $category->setRelation(
                'childrenRecursive',
                $childrenByParent->get($category->id, collect())->values()
            );
        });

        return $categories;
    }

    private function attachImageOverrides(Collection $categories, ?int $restaurantId): Collection
    {
        if ($categories->isEmpty()) {
            return $categories;
        }

        if (!$restaurantId) {
            $categories->each(function (MarketplaceCategory $category) {
                $category->setRelation('activeImageOverride', null);
            });

            return $categories;
        }

        $ids = $this->collectTreeCategoryIds($categories);
        if ($ids === []) {
            return $categories;
        }

        $overrides = MarketplaceCategoryOverride::query()
            ->where('restaurant_id', $restaurantId)
            ->whereIn('category_id', $ids)
            ->get()
            ->keyBy('category_id');

        $apply = function (Collection $nodes) use (&$apply, $overrides) {
            $nodes->each(function (MarketplaceCategory $category) use (&$apply, $overrides) {
                $category->setRelation(
                    'activeImageOverride',
                    $overrides->get($category->id)
                );

                $children = $category->getRelationValue('childrenRecursive');
                if ($children instanceof Collection && $children->isNotEmpty()) {
                    $apply($children);
                }
            });
        };

        $apply($categories);

        return $categories;
    }

    private function collectTreeCategoryIds(Collection $categories): array
    {
        $ids = [];

        $walk = function (Collection $nodes) use (&$walk, &$ids) {
            $nodes->each(function (MarketplaceCategory $category) use (&$walk, &$ids) {
                $ids[] = (int) $category->id;

                $children = $category->getRelationValue('childrenRecursive');
                if ($children instanceof Collection && $children->isNotEmpty()) {
                    $walk($children);
                }
            });
        };

        $walk($categories);

        return array_values(array_unique(array_filter($ids)));
    }

    private function isDescendantOf(MarketplaceCategory $candidateParent, MarketplaceCategory $category): bool
    {
        $current = $candidateParent;

        while ($current) {
            if ($current->id === $category->id) {
                return true;
            }

            if (!$current->parent_id) {
                return false;
            }

            $current = MarketplaceCategory::query()->find($current->parent_id);
        }

        return false;
    }

    private function buildUniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name);
        if ($base === '') {
            $base = 'marketplace-category';
        }

        $slug = $base;
        $suffix = 2;

        while (
            MarketplaceCategory::query()
                ->where('slug', $slug)
                ->when($ignoreId, fn ($query) => $query->where('id', '!=', $ignoreId))
                ->exists()
        ) {
            $slug = $base . '-' . $suffix;
            $suffix++;
        }

        return $slug;
    }

    private function withScopedItemCount(Builder $query, ?int $restaurantId = null): Builder
    {
        return $query->withCount([
            'items as items_count' => function ($itemsQuery) use ($restaurantId) {
                if ($restaurantId) {
                    $itemsQuery->where('restaurant_id', $restaurantId);
                }
            },
        ]);
    }

    private function storeUploadedImage(Request $request): ?string
    {
        if (!$request->hasFile('image')) {
            return null;
        }

        return app(PublicMediaStorage::class)->store($request->file('image'), 'marketplace-categories');
    }

    private function syncCategoryImage(Request $request, ?string $currentPath): ?string
    {
        if ((bool) $request->boolean('remove_image') && !$request->hasFile('image')) {
            $this->deleteStoredImage($currentPath);

            return null;
        }

        if (!$request->hasFile('image')) {
            return $currentPath;
        }

        $newPath = $this->storeUploadedImage($request);

        if ($newPath && $currentPath && $currentPath !== $newPath) {
            $this->deleteStoredImage($currentPath);
        }

        return $newPath ?: $currentPath;
    }

    private function syncCategoryOverrideImage(Request $request, MarketplaceCategory $category, int $restaurantId): void
    {
        $existing = MarketplaceCategoryOverride::query()
            ->where('category_id', $category->id)
            ->where('restaurant_id', $restaurantId)
            ->first();

        if ((bool) $request->boolean('remove_image') && !$request->hasFile('image')) {
            if ($existing) {
                $this->deleteStoredImage($existing->image_path);
                $existing->delete();
            }

            return;
        }

        if (!$request->hasFile('image')) {
            return;
        }

        $newPath = $this->storeUploadedImage($request);
        if (!$newPath) {
            return;
        }

        if ($existing && $existing->image_path && $existing->image_path !== $newPath) {
            $this->deleteStoredImage($existing->image_path);
        }

        MarketplaceCategoryOverride::query()->updateOrCreate(
            [
                'category_id' => $category->id,
                'restaurant_id' => $restaurantId,
            ],
            [
                'image_path' => $newPath,
            ]
        );
    }

    private function deleteStoredImage(?string $path): void
    {
        app(PublicMediaStorage::class)->delete($path);
    }

    private function resolveImageUrl(?string $path): ?string
    {
        return app(PublicMediaStorage::class)->publicUrl($path);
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
