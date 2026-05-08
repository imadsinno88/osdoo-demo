<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Item;
use App\Models\Restaurant;
use App\Support\PublicMediaStorage;
use App\Support\ResolvesRestaurantContext;
use App\Services\PlanEnforcement;
use Illuminate\Http\Request;

class CategoryController extends Controller
{
    use ResolvesRestaurantContext;

    public function index(Request $request)
    {
        $restaurantId = $this->getRestaurantId($request);

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context not found',
            ], 403);
        }

        $categories = Category::where('restaurant_id', $restaurantId)
            ->withCount('items')
            ->orderBy('created_at', 'desc')
            ->get();

        return response()->json([
            'success' => true,
            'categories' => $categories->map(fn ($category) => $this->serializeCategory($category))->values(),
        ]);
    }

    public function store(Request $request)
    {
        $restaurantId = $this->getRestaurantId($request);

        if (!$restaurantId) {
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
            'max_categories',
            Category::query()->where('restaurant_id', $restaurantId)->count(),
            'Upgrade your plan to add more categories.'
        );
        if ($limitResponse) {
            return $limitResponse;
        }

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'image' => 'nullable|string|max:2048',
        ]);

        $cleanName = $this->normalizeCategoryName($validated['name']);

        if ($cleanName === '') {
            return response()->json([
                'success' => false,
                'message' => 'Category name is required',
            ], 422);
        }

        $exists = Category::where('restaurant_id', $restaurantId)
            ->get()
            ->contains(function ($category) use ($cleanName) {
                return mb_strtolower($this->normalizeCategoryName($category->name)) === mb_strtolower($cleanName);
            });

        if ($exists) {
            return response()->json([
                'success' => false,
                'message' => 'Category already exists',
            ], 422);
        }

        $category = Category::create([
            'restaurant_id' => $restaurantId,
            'name' => $cleanName,
            'image' => array_key_exists('image', $validated)
                ? (app(PublicMediaStorage::class)->normalizeForDatabase($validated['image']) ?: null)
                : null,
            'is_active' => true,
        ])->loadCount('items');

        return response()->json([
            'success' => true,
            'category' => $this->serializeCategory($category),
        ], 201);
    }

    public function update(Request $request, $id)
    {
        $restaurantId = $this->getRestaurantId($request);

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context not found',
            ], 403);
        }

        $category = Category::where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->first();

        if (!$category) {
            return response()->json([
                'success' => false,
                'message' => 'Category not found',
            ], 404);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'image' => 'nullable|string|max:2048',
        ]);

        $cleanName = $this->normalizeCategoryName($validated['name']);

        if ($cleanName === '') {
            return response()->json([
                'success' => false,
                'message' => 'Category name is required',
            ], 422);
        }

        $exists = Category::where('restaurant_id', $restaurantId)
            ->where('id', '!=', $category->id)
            ->get()
            ->contains(function ($existingCategory) use ($cleanName) {
                return mb_strtolower($this->normalizeCategoryName($existingCategory->name)) === mb_strtolower($cleanName);
            });

        if ($exists) {
            return response()->json([
                'success' => false,
                'message' => 'Category already exists',
            ], 422);
        }

        $category->update([
            'name' => $cleanName,
            'image' => array_key_exists('image', $validated)
                ? (app(PublicMediaStorage::class)->normalizeForDatabase($validated['image']) ?: null)
                : $category->image,
        ]);

        return response()->json([
            'success' => true,
            'category' => $this->serializeCategory($category->fresh()->loadCount('items')),
        ]);
    }

    public function destroy(Request $request, $id)
    {
        $restaurantId = $this->getRestaurantId($request);

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context not found',
            ], 403);
        }

        $category = Category::where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->first();

        if (!$category) {
            return response()->json([
                'success' => false,
                'message' => 'Category not found',
            ], 404);
        }

        $hasItems = Item::where('restaurant_id', $restaurantId)
            ->where('category_id', $category->id)
            ->exists();

        if ($hasItems) {
            return response()->json([
                'success' => false,
                'message' => 'Cannot delete category with existing items',
            ], 422);
        }

        $category->delete();

        return response()->json([
            'success' => true,
            'message' => 'Category deleted successfully',
        ]);
    }

    private function getRestaurantId(Request $request): ?int
    {
        return $this->resolveRestaurantIdForUser($request->user());
    }

    private function normalizeCategoryName(string $name): string
    {
        $name = trim($name);
        $name = preg_replace('/\s+/u', ' ', $name);

        return $name ?? '';
    }

    private function serializeCategory(Category $category): array
    {
        return [
            'id' => $category->id,
            'restaurant_id' => $category->restaurant_id,
            'name' => $category->name,
            'image' => $this->resolveImageUrl($category->image),
            'is_active' => (bool) ($category->is_active ?? true),
            'items_count' => (int) ($category->items_count ?? 0),
            'created_at' => $category->created_at,
            'updated_at' => $category->updated_at,
        ];
    }

    private function resolveImageUrl(?string $image): ?string
    {
        return app(PublicMediaStorage::class)->publicUrl($image);
    }

}
