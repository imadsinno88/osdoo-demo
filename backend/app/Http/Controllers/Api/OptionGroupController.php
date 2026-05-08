<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Item;
use App\Models\OptionGroup;
use App\Models\Restaurant;
use App\Support\ResolvesCurrency;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class OptionGroupController extends Controller
{
    use ResolvesCurrency;

    public function index(Request $request)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'No restaurant context found for this user.',
            ], 422);
        }

        $groups = OptionGroup::query()
            ->where('restaurant_id', $restaurantId)
            ->with('options')
            ->latest()
            ->get();

        return response()->json([
            'success' => true,
            'currency' => $this->resolveRestaurantCurrencyCode($restaurantId),
            'groups' => $groups,
        ]);
    }

    public function store(Request $request)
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
            'is_required' => 'nullable|boolean',
            'min_select' => 'nullable|integer|min:0',
            'max_select' => 'nullable|integer|min:1',
        ]);

        $minSelect = (int) ($validated['min_select'] ?? 0);
        $maxSelect = (int) ($validated['max_select'] ?? 1);

        if ($maxSelect < $minSelect) {
            return response()->json([
                'success' => false,
                'message' => 'max_select must be greater than or equal to min_select.',
            ], 422);
        }

        $group = OptionGroup::create([
            'restaurant_id' => $restaurantId,
            'name' => $validated['name'],
            'is_required' => (bool) ($validated['is_required'] ?? false),
            'min_select' => $minSelect,
            'max_select' => $maxSelect,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Option group created successfully.',
            'currency' => $this->resolveRestaurantCurrencyCode($restaurantId),
            'group' => $group->load('options'),
        ], 201);
    }

    public function show(Request $request, int $id)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'No restaurant context found for this user.',
            ], 422);
        }

        $group = OptionGroup::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->with('options')
            ->first();

        if (!$group) {
            return response()->json([
                'success' => false,
                'message' => 'Option group not found.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'currency' => $this->resolveRestaurantCurrencyCode($restaurantId),
            'group' => $group,
        ]);
    }

    public function update(Request $request, int $id)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'No restaurant context found for this user.',
            ], 422);
        }

        $group = OptionGroup::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->first();

        if (!$group) {
            return response()->json([
                'success' => false,
                'message' => 'Option group not found.',
            ], 404);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'is_required' => 'nullable|boolean',
            'min_select' => 'nullable|integer|min:0',
            'max_select' => 'nullable|integer|min:1',
        ]);

        $minSelect = (int) ($validated['min_select'] ?? 0);
        $maxSelect = (int) ($validated['max_select'] ?? 1);

        if ($maxSelect < $minSelect) {
            return response()->json([
                'success' => false,
                'message' => 'max_select must be greater than or equal to min_select.',
            ], 422);
        }

        $group->update([
            'name' => $validated['name'],
            'is_required' => (bool) ($validated['is_required'] ?? false),
            'min_select' => $minSelect,
            'max_select' => $maxSelect,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Option group updated successfully.',
            'currency' => $this->resolveRestaurantCurrencyCode($restaurantId),
            'group' => $group->load('options'),
        ]);
    }

    public function destroy(Request $request, int $id)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'No restaurant context found for this user.',
            ], 422);
        }

        $group = OptionGroup::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $id)
            ->first();

        if (!$group) {
            return response()->json([
                'success' => false,
                'message' => 'Option group not found.',
            ], 404);
        }

        $group->delete();

        return response()->json([
            'success' => true,
            'message' => 'Option group deleted successfully.',
        ]);
    }

    public function attachToItem(Request $request, int $itemId)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'No restaurant context found for this user.',
            ], 422);
        }

        $validated = $request->validate([
            'group_ids' => 'required|array|min:1',
            'group_ids.*' => 'integer',
        ]);

        $item = Item::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $itemId)
            ->first();

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Item not found.',
            ], 404);
        }

        $groupIds = OptionGroup::query()
            ->where('restaurant_id', $restaurantId)
            ->whereIn('id', $validated['group_ids'])
            ->pluck('id')
            ->values()
            ->all();

        $item->optionGroups()->sync($groupIds);

        return response()->json([
            'success' => true,
            'message' => 'Option groups attached successfully.',
            'currency' => $this->resolveRestaurantCurrencyCode($restaurantId),
            'item' => $item->load('optionGroups.options'),
        ]);
    }

    public function itemGroups(Request $request, int $itemId)
    {
        $user = $request->user();

        if ($user) {
            $restaurantId = $this->resolveRestaurantId($user);

            if (!$restaurantId) {
                return response()->json([
                    'success' => false,
                    'message' => 'No restaurant context found for this user.',
                ], 422);
            }

            $item = Item::query()
                ->where('restaurant_id', $restaurantId)
                ->where('id', $itemId)
                ->with('optionGroups.options')
                ->first();

            if (!$item) {
                return response()->json([
                    'success' => false,
                    'message' => 'Item not found.',
                ], 404);
            }

            return response()->json([
                'success' => true,
                'currency' => $this->resolveRestaurantCurrencyCode($restaurantId),
                'item' => $item,
                'groups' => $item->optionGroups,
            ]);
        }

        $restaurantSlug = trim((string) $request->query('restaurant_slug', ''));

        if ($restaurantSlug === '') {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context is required.',
            ], 422);
        }

        $restaurant = Restaurant::query()
            ->where('slug', $restaurantSlug)
            ->where('is_active', true)
            ->first();

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found.',
            ], 404);
        }

        $item = Item::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('id', $itemId)
            ->where('is_available', true)
            ->with('optionGroups.options')
            ->first();

        if (!$item) {
            return response()->json([
                'success' => false,
                'message' => 'Item not found.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'currency' => $this->resolveRestaurantCurrencyCode((int) $restaurant->id),
            'item' => $item,
            'groups' => $item->optionGroups,
        ]);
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
