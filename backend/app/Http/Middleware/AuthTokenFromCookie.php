<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * AuthTokenFromCookie
 *
 * Reads the Sanctum plain-text token from the HttpOnly `auth_token` cookie
 * and promotes it to a standard `Authorization: Bearer` header so that the
 * existing `auth:sanctum` guard keeps working without any changes.
 *
 * This lets the frontend stop storing the token in localStorage/sessionStorage
 * while keeping the backend token-based auth contract unchanged.
 */
class AuthTokenFromCookie
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->headers->has('Authorization')) {
            return $next($request);
        }

        $cookieToken = $request->cookie('auth_token');

        if (!is_string($cookieToken) || trim($cookieToken) === '') {
            return $next($request);
        }

        // Cookie-to-bearer promotion is intentionally restricted to trusted
        // browser origins only. Without this guard, a cross-site request could
        // replay the HttpOnly auth cookie and gain authenticated API access
        // even though the frontend never sent an explicit Authorization header.
        //
        // Normal Authorization header requests are left untouched, and same
        // origin / configured frontend origins continue to work as before.
        if ($this->isTrustedCookiePromotionRequest($request)) {
            $request->headers->set(
                'Authorization',
                'Bearer ' . trim($cookieToken)
            );
        }

        return $next($request);
    }

    private function isTrustedCookiePromotionRequest(Request $request): bool
    {
        $requestOrigin = $this->extractRequestOrigin($request);

        if ($requestOrigin === null) {
            return false;
        }

        return in_array($requestOrigin, $this->allowedOrigins($request), true);
    }

    private function extractRequestOrigin(Request $request): ?string
    {
        foreach (['Origin', 'Referer'] as $headerName) {
            $value = trim((string) $request->headers->get($headerName, ''));

            if ($value === '') {
                continue;
            }

            $origin = $this->normalizeOrigin($value);

            if ($origin !== null) {
                return $origin;
            }
        }

        return null;
    }

    private function allowedOrigins(Request $request): array
    {
        $candidates = array_filter([
            config('app.url'),
            config('app.frontend_url'),
            $request->getSchemeAndHttpHost(),
            'http://127.0.0.1:8000',
            'http://localhost:8000',
            'http://localhost:5173',
        ], static fn ($value) => is_string($value) && trim($value) !== '');

        $allowed = [];

        foreach ($candidates as $candidate) {
            $origin = $this->normalizeOrigin((string) $candidate);

            if ($origin !== null) {
                $allowed[] = $origin;
            }
        }

        return array_values(array_unique($allowed));
    }

    private function normalizeOrigin(string $value): ?string
    {
        $parts = parse_url(trim($value));

        if (!is_array($parts) || empty($parts['scheme']) || empty($parts['host'])) {
            return null;
        }

        $scheme = strtolower((string) $parts['scheme']);
        $host = strtolower((string) $parts['host']);
        $port = isset($parts['port']) ? ':' . (int) $parts['port'] : '';

        return $scheme . '://' . $host . $port;
    }
}
