<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Restaurant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class RestaurantController extends Controller
{
    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized.',
            ], 401);
        }

        $restaurant = $this->resolveRestaurant($user);

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'restaurant' => [
                'id' => $restaurant->id,
                'name' => $restaurant->name,
                'slug' => $restaurant->slug,
                'phone' => $restaurant->phone,
                'email' => $restaurant->email,
                'is_verified' => (bool) ($restaurant->is_verified ?? false),
            ],
        ]);
    }

    public function qrData(Request $request): JsonResponse
    {
        $user = $request->user();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized.',
            ], 401);
        }

        $restaurant = $this->resolveRestaurant($user);

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found.',
            ], 404);
        }

        $frontendUrl = rtrim(config('app.frontend_url', env('FRONTEND_URL', 'http://localhost:5173')), '/');
        $menuUrl = $frontendUrl . '/menu/' . $restaurant->slug;

        $tables = [];
        for ($i = 1; $i <= 20; $i++) {
            $tables[] = [
                'number' => $i,
                'url' => $menuUrl . '?table=' . $i,
            ];
        }

        return response()->json([
            'success' => true,
            'restaurant' => [
                'id' => $restaurant->id,
                'name' => $restaurant->name,
                'slug' => $restaurant->slug,
            ],
            'menu_url' => $menuUrl,
            'tables' => $tables,
        ]);
    }

    private function resolveRestaurant($user): ?Restaurant
    {
        if (!$user) {
            return null;
        }

        if (!empty($user->restaurant_id)) {
            $restaurant = Restaurant::find($user->restaurant_id);
            if ($restaurant) {
                return $restaurant;
            }
        }

        if (Schema::hasColumn('restaurants', 'owner_id')) {
            $restaurant = Restaurant::where('owner_id', $user->id)->first();
            if ($restaurant) {
                return $restaurant;
            }
        }

        if (Schema::hasColumn('restaurants', 'user_id')) {
            $restaurant = Restaurant::where('user_id', $user->id)->first();
            if ($restaurant) {
                return $restaurant;
            }
        }

        return null;
    }
}