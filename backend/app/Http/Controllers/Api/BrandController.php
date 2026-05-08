<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Brand;
use App\Support\ResolvesRestaurantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class BrandController extends Controller
{
    use ResolvesRestaurantContext;

    public function index(Request $request): JsonResponse
    {
        $restaurantId = $this->resolveRestaurantIdForUser($request->user());
        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context not found',
            ], 403);
        }

        $brands = Brand::query()
            ->where('restaurant_id', $restaurantId)
            ->withCount('items')
            ->orderBy('name')
            ->get();

        return response()->json([
            'success' => true,
            'brands' => $brands,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $restaurantId = $this->resolveRestaurantIdForUser($request->user());
        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context not found',
            ], 403);
        }

        $request->merge([
            'name' => $this->normalizeName((string) $request->input('name')),
        ]);

        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:255',
                Rule::unique('brands', 'name')->where(
                    fn ($query) => $query->where('restaurant_id', $restaurantId)
                ),
            ],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $name = $this->normalizeName($validated['name']);
        if ($name === '') {
            return response()->json([
                'success' => false,
                'message' => 'Brand name is required',
            ], 422);
        }

        $brand = Brand::query()->create([
            'restaurant_id' => $restaurantId,
            'name' => $name,
            'slug' => $this->buildUniqueSlug($restaurantId, $name),
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Brand created successfully',
            'brand' => $brand->loadCount('items'),
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $restaurantId = $this->resolveRestaurantIdForUser($request->user());
        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context not found',
            ], 403);
        }

        $brand = Brand::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->first();

        if (!$brand) {
            return response()->json([
                'success' => false,
                'message' => 'Brand not found',
            ], 404);
        }

        $request->merge([
            'name' => $this->normalizeName((string) $request->input('name')),
        ]);

        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:255',
                Rule::unique('brands', 'name')
                    ->ignore($brand->id)
                    ->where(fn ($query) => $query->where('restaurant_id', $restaurantId)),
            ],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $name = $this->normalizeName($validated['name']);
        if ($name === '') {
            return response()->json([
                'success' => false,
                'message' => 'Brand name is required',
            ], 422);
        }

        $brand->update([
            'name' => $name,
            'slug' => $this->buildUniqueSlug($restaurantId, $name, $brand->id),
            'is_active' => (bool) ($validated['is_active'] ?? $brand->is_active),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Brand updated successfully',
            'brand' => $brand->fresh()->loadCount('items'),
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $restaurantId = $this->resolveRestaurantIdForUser($request->user());
        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context not found',
            ], 403);
        }

        $brand = Brand::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->first();

        if (!$brand) {
            return response()->json([
                'success' => false,
                'message' => 'Brand not found',
            ], 404);
        }

        $brand->delete();

        return response()->json([
            'success' => true,
            'message' => 'Brand deleted successfully',
        ]);
    }

    private function normalizeName(string $name): string
    {
        $name = trim($name);
        $name = preg_replace('/\s+/u', ' ', $name);

        return $name ?? '';
    }

    private function buildUniqueSlug(int $restaurantId, string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name);
        if ($base === '') {
            $base = 'brand';
        }

        $slug = $base;
        $suffix = 2;

        while (
            Brand::query()
                ->where('restaurant_id', $restaurantId)
                ->where('slug', $slug)
                ->when($ignoreId, fn ($query) => $query->where('id', '!=', $ignoreId))
                ->exists()
        ) {
            $slug = $base . '-' . $suffix;
            $suffix++;
        }

        return $slug;
    }
}
