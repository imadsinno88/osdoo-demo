<?php

namespace App\Http\Middleware;

use App\Support\PlatformMaintenance;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnforceMaintenanceMode
{
    public function handle(Request $request, Closure $next, string $scope = 'public'): Response
    {
        if (!PlatformMaintenance::isEnabled()) {
            return $next($request);
        }

        if ($scope === 'public') {
            return PlatformMaintenance::response('public');
        }

        if (PlatformMaintenance::allowsUser($request->user())) {
            return $next($request);
        }

        return PlatformMaintenance::response($request->user()?->role);
    }
}
