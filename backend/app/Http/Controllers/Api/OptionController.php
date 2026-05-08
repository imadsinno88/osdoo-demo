<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Option;
use App\Models\OptionGroup;
use App\Models\Restaurant;
use App\Support\ResolvesCurrency;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class OptionController extends Controller
{
    use ResolvesCurrency;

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
            'group_id' => 'required|integer',
            'name' => 'required|string|max:255',
            'price' => 'nullable|numeric|min:0',
        ]);

        $group = OptionGroup::query()
            ->where('restaurant_id', $restaurantId)
            ->where('id', $validated['group_id'])
            ->first();

        if (!$group) {
            return response()->json([
                'success' => false,
                'message' => 'Option group not found.',
            ], 404);
        }

        $option = Option::create([
            'group_id' => $group->id,
            'name' => $validated['name'],
            'price' => round((float) ($validated['price'] ?? 0), 2),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Option created successfully.',
            'currency' => $this->resolveRestaurantCurrencyCode($restaurantId),
            'option' => $option,
        ], 201);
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

        $option = Option::query()
            ->where('id', $id)
            ->whereHas('group', function ($query) use ($restaurantId) {
                $query->where('restaurant_id', $restaurantId);
            })
            ->first();

        if (!$option) {
            return response()->json([
                'success' => false,
                'message' => 'Option not found.',
            ], 404);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'price' => 'nullable|numeric|min:0',
        ]);

        $option->update([
            'name' => $validated['name'],
            'price' => round((float) ($validated['price'] ?? 0), 2),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Option updated successfully.',
            'currency' => $this->resolveRestaurantCurrencyCode($restaurantId),
            'option' => $option,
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

        $option = Option::query()
            ->where('id', $id)
            ->whereHas('group', function ($query) use ($restaurantId) {
                $query->where('restaurant_id', $restaurantId);
            })
            ->first();

        if (!$option) {
            return response()->json([
                'success' => false,
                'message' => 'Option not found.',
            ], 404);
        }

        $option->delete();

        return response()->json([
            'success' => true,
            'message' => 'Option deleted successfully.',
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
