<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Symfony\Component\HttpFoundation\Response;

class EnsureDriver
{
    public function handle(Request $request, Closure $next): Response
    {
        $role = strtolower(str_replace('-', '_', (string) $request->user()?->role));

        if ($role !== 'driver') {
            return response()->json([
                'success' => false,
                'message' => 'Driver access only.',
            ], Response::HTTP_FORBIDDEN);
        }

        $user = $request->user();
        if (Schema::hasColumn('users', 'is_active') && isset($user->is_active) && ! $user->is_active) {
            return response()->json([
                'success' => false,
                'message' => 'This driver account is disabled.',
            ], Response::HTTP_FORBIDDEN);
        }

        if (! $user?->restaurant_id) {
            return response()->json([
                'success' => false,
                'message' => 'This driver account is not linked to a business.',
            ], Response::HTTP_FORBIDDEN);
        }

        $user->loadMissing('restaurant');
        $restaurant = $user->restaurant;

        if (! $restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'This driver account is not linked to an active business.',
            ], Response::HTTP_FORBIDDEN);
        }

        if (Schema::hasColumn('restaurants', 'is_active') && isset($restaurant->is_active) && ! $restaurant->is_active) {
            return response()->json([
                'success' => false,
                'message' => 'This business is currently disabled.',
            ], Response::HTTP_FORBIDDEN);
        }

        return $next($request);
    }
}
