<?php

use App\Models\Restaurant;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\Schema;

// مهم جدًا:
// إجبار broadcasting auth على استخدام Sanctum بدل auth الافتراضي
Broadcast::routes([
    'middleware' => ['auth:sanctum'],
]);

Broadcast::channel('restaurant.{restaurantId}', function ($user, $restaurantId) {
    if (!$user) {
        return false;
    }

    if (!empty($user->restaurant_id)) {
        return (int) $user->restaurant_id === (int) $restaurantId;
    }

    if (Schema::hasColumn('restaurants', 'owner_id')) {
        $resolvedRestaurantId = Restaurant::query()
            ->where('owner_id', $user->id)
            ->value('id');

        if ($resolvedRestaurantId) {
            return (int) $resolvedRestaurantId === (int) $restaurantId;
        }
    }

    if (Schema::hasColumn('restaurants', 'user_id')) {
        $resolvedRestaurantId = Restaurant::query()
            ->where('user_id', $user->id)
            ->value('id');

        if ($resolvedRestaurantId) {
            return (int) $resolvedRestaurantId === (int) $restaurantId;
        }
    }

    return false;
});