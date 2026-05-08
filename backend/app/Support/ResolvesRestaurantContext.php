<?php

namespace App\Support;

use App\Models\Restaurant;
use Illuminate\Support\Facades\Schema;

trait ResolvesRestaurantContext
{
    protected function resolveRestaurantIdForUser($user): ?int
    {
        if (! $user) {
            return null;
        }

        if (! empty($user->restaurant_id)) {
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
