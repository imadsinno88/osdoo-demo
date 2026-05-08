<?php

namespace App\Services;

use App\Models\Restaurant;
use Illuminate\Http\JsonResponse;

/**
 * Centralized plan checks for owner-facing APIs. Does not run for platform admin.
 */
class PlanEnforcement
{
    /**
     * @return JsonResponse|void Returns a 403 JSON response when the feature is not enabled.
     */
    public static function responseIfMissingFeature(
        ?Restaurant $restaurant,
        string $featureName,
        string $message = 'Upgrade required'
    ): ?JsonResponse {
        if (! $restaurant) {
            return null;
        }

        if ($restaurant->hasFeature($featureName)) {
            return null;
        }

        return response()->json([
            'success' => false,
            'message' => $message,
        ], 403);
    }

    /**
     * @return JsonResponse|void Returns 422 when currentCount >= feature limit.
     */
    public static function responseIfOverLimit(
        ?Restaurant $restaurant,
        string $limitKey,
        int $currentCount,
        string $message = 'Plan limit reached'
    ): ?JsonResponse {
        if (! $restaurant) {
            return null;
        }

        $limit = $restaurant->featureLimit($limitKey);

        if ($limit === null) {
            return null;
        }

        if ($currentCount < $limit) {
            return null;
        }

        return response()->json([
            'success' => false,
            'message' => $message,
        ], 422);
    }

    /**
     * @see responseIfMissingFeature()
     */
    public static function ensureHasFeature(
        ?Restaurant $restaurant,
        string $featureName,
        string $message = 'Upgrade required'
    ): ?JsonResponse {
        return self::responseIfMissingFeature($restaurant, $featureName, $message);
    }

    /**
     * @see responseIfOverLimit()
     */
    public static function ensureWithinLimit(
        ?Restaurant $restaurant,
        string $limitKey,
        int $currentCount,
        string $message = 'Plan limit reached'
    ): ?JsonResponse {
        return self::responseIfOverLimit($restaurant, $limitKey, $currentCount, $message);
    }
}
