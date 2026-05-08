<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Blocks owner / driver users when their business is not approved
 * (pending or rejected). Admins, customers, and unscoped roles are not
 * affected.
 */
class EnsureApprovedOwnerBusiness
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user) {
            return $next($request);
        }

        $role = strtolower(str_replace('-', '_', (string) $user->role));

        if (in_array($role, ['admin', 'super_admin'], true)) {
            return $next($request);
        }

        if (! in_array($role, ['owner', 'driver'], true)) {
            return $next($request);
        }

        if (! $user->restaurant_id) {
            return $next($request);
        }

        $user->loadMissing('restaurant');
        $restaurant = $user->restaurant;

        if (! $restaurant) {
            return $next($request);
        }

        if (! $restaurant->isApproved()) {
            return response()->json([
                'success' => false,
                'message' => 'Your business is under review',
            ], Response::HTTP_FORBIDDEN);
        }

        return $next($request);
    }
}
