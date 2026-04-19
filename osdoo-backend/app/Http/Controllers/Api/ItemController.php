<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Item;
use App\Models\Category;
use Illuminate\Support\Facades\Storage;

class ItemController extends Controller
{
    public function index(Request $request)
    {
        $restaurantId = $request->user()->restaurant_id;

        $items = Item::with('category')
            ->where('restaurant_id', $restaurantId)
            ->latest()
            ->get();

        return response()->json([
            'success' => true,
            'items' => $items,
        ]);
    }

    public function store(Request $request)
    {
        $restaurantId = $request->user()->restaurant_id;

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'price' => 'required|numeric|min:0',
            'category_id' => 'required|integer',
            'description' => 'nullable|string',
            'image' => 'nullable|string|max:2048',
            'file' => 'nullable|file|mimes:jpg,jpeg,png,webp,gif|max:4096',
            'is_available' => 'nullable|boolean',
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

        $imagePath = null;

        if ($request->hasFile('file')) {
            $imagePath = $request->file('file')->store('items', 'public');
        } elseif (!empty($validated['image'])) {
            $imagePath = trim($validated['image']);
        }

        $item = Item::create([
            'restaurant_id' => $restaurantId,
            'category_id' => $category->id,
            'name' => $cleanName,
            'description' => $validated['description'] ?? null,
            'price' => $validated['price'],
            'image' => $imagePath,
            'is_available' => (bool) ($validated['is_available'] ?? true),
        ]);

        $item->load('category');

        return response()->json([
            'success' => true,
            'message' => 'Item created successfully',
            'item' => $item,
        ], 201);
    }

    public function update(Request $request, $id)
    {
        $restaurantId = $request->user()->restaurant_id;

        $item = Item::where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->first();

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Item not found',
            ], 404);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'price' => 'required|numeric|min:0',
            'category_id' => 'required|integer',
            'description' => 'nullable|string',
            'image' => 'nullable|string|max:2048',
            'file' => 'nullable|file|mimes:jpg,jpeg,png,webp,gif|max:4096',
            'is_available' => 'nullable|boolean',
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

        $imagePath = $item->image;

        if ($request->hasFile('file')) {
            if (
                $item->image &&
                !str_starts_with($item->image, 'http') &&
                Storage::disk('public')->exists($item->image)
            ) {
                Storage::disk('public')->delete($item->image);
            }

            $imagePath = $request->file('file')->store('items', 'public');
        } elseif (array_key_exists('image', $validated)) {
            $imagePath = !empty($validated['image']) ? trim($validated['image']) : null;
        }

        $item->update([
            'category_id' => $category->id,
            'name' => $cleanName,
            'description' => $validated['description'] ?? null,
            'price' => $validated['price'],
            'image' => $imagePath,
            'is_available' => (bool) ($validated['is_available'] ?? true),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Item updated successfully',
            'item' => $item->load('category'),
        ]);
    }

    public function destroy(Request $request, $id)
    {
        $restaurantId = $request->user()->restaurant_id;

        $item = Item::where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->first();

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Item not found',
            ], 404);
        }

        if (
            $item->image &&
            !str_starts_with($item->image, 'http') &&
            Storage::disk('public')->exists($item->image)
        ) {
            Storage::disk('public')->delete($item->image);
        }

        $item->delete();

        return response()->json([
            'success' => true,
            'message' => 'Item deleted successfully',
        ]);
    }

    private function findRestaurantCategory(int $restaurantId, int $categoryId): ?Category
    {
        return Category::where('restaurant_id', $restaurantId)
            ->where('id', $categoryId)
            ->first();
    }

    private function normalizeItemName(string $name): string
    {
        $name = trim($name);
        $name = preg_replace('/\s+/u', ' ', $name);

        return $name ?? '';
    }
}