<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Prevents `driver` users from calling owner dashboard APIs (items, settings, etc.).
 * Drivers use /api/driver/* and /api/me only.
 */
class RejectDriverFromOwnerApi
{
    public function handle(Request $request, Closure $next): Response
    {
        $role = strtolower(str_replace('-', '_', (string) $request->user()?->role));

        if ($role === 'driver') {
            return response()->json([
                'success' => false,
                'message' => 'This action is not available for driver accounts.',
            ], Response::HTTP_FORBIDDEN);
        }

        return $next($request);
    }
}
