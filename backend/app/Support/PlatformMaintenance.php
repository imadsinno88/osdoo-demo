<?php

namespace App\Support;

use App\Models\PlatformSetting;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\Response;

class PlatformMaintenance
{
    public static function isEnabled(?PlatformSetting $settings = null): bool
    {
        $settings ??= PlatformSetting::current();

        return (bool) ($settings->maintenance_enabled ?? false);
    }

    public static function allowsUser(?User $user, ?PlatformSetting $settings = null): bool
    {
        return static::allowsRole($user?->role, $settings);
    }

    public static function allowsRole(?string $role, ?PlatformSetting $settings = null): bool
    {
        if (!static::isEnabled($settings)) {
            return true;
        }

        $settings ??= PlatformSetting::current();
        $normalizedRole = static::normalizeRole($role);

        // Admin access stays preserved for platform safety so maintenance mode
        // never locks the operators out of the settings used to disable it.
        if (in_array($normalizedRole, ['admin', 'super_admin'], true)) {
            return true;
        }

        if ($normalizedRole === 'owner') {
            return (bool) ($settings->maintenance_allow_owner_access ?? false);
        }

        return false;
    }

    public static function response(?string $role = null, ?PlatformSetting $settings = null): JsonResponse
    {
        $settings ??= PlatformSetting::current();
        $payload = static::payload($settings, $role);

        return response()->json([
            'success' => false,
            'code' => 'maintenance_mode',
            'message' => $payload['message'],
            'maintenance' => $payload,
        ], Response::HTTP_SERVICE_UNAVAILABLE);
    }

    public static function payload(?PlatformSetting $settings = null, ?string $role = null): array
    {
        $settings ??= PlatformSetting::current();
        $title = trim((string) ($settings->maintenance_title ?? ''));
        $message = trim((string) ($settings->maintenance_message ?? ''));
        $supportText = trim((string) ($settings->maintenance_support_text ?? ''));

        return [
            'enabled' => true,
            'title' => $title !== '' ? $title : 'Scheduled maintenance in progress',
            'message' => $message !== ''
                ? $message
                : 'We are temporarily unavailable while platform maintenance is in progress. Please try again shortly.',
            'support_text' => $supportText !== '' ? $supportText : null,
            'allow_admin_access' => (bool) ($settings->maintenance_allow_admin_access ?? true),
            'allow_owner_access' => (bool) ($settings->maintenance_allow_owner_access ?? false),
            'access_role' => static::normalizeRole($role),
        ];
    }

    public static function normalizeRole(?string $role): string
    {
        return strtolower(str_replace('-', '_', trim((string) $role)));
    }
}
