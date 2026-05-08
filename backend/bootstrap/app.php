<?php

use App\Http\Middleware\AuthTokenFromCookie;
use App\Http\Middleware\DevCorsHeaders;
use App\Http\Middleware\EnforceMaintenanceMode;
use App\Http\Middleware\EnforceDemoModeSafety;
use App\Http\Middleware\EnsureAdmin;
use App\Http\Middleware\EnsureApprovedOwnerBusiness;
use App\Http\Middleware\EnsureDriver;
use App\Http\Middleware\EnsureOwner;
use App\Http\Middleware\RejectDriverFromOwnerApi;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\HandleCors;
use Symfony\Component\HttpFoundation\Response;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        channels: __DIR__.'/../routes/channels.php',
        web: __DIR__ . '/../routes/web.php',
        api: __DIR__ . '/../routes/api.php',
        commands: __DIR__ . '/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->api(prepend: [
            HandleCors::class,
            AuthTokenFromCookie::class,
            EnforceDemoModeSafety::class,
        ]);

        $middleware->alias([
            'admin' => EnsureAdmin::class,
            'owner' => EnsureOwner::class,
            'maintenance' => EnforceMaintenanceMode::class,
            'demo_safe' => EnforceDemoModeSafety::class,
            'approved_business' => EnsureApprovedOwnerBusiness::class,
            'driver' => EnsureDriver::class,
            'reject_driver_from_owner' => RejectDriverFromOwnerApi::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->render(function (AuthenticationException $e, $request) {
            if ($request->is('api/*')) {
                return response()->json([
                    'message' => 'Unauthenticated.',
                ], Response::HTTP_UNAUTHORIZED);
            }
        });
    })
    ->create();
