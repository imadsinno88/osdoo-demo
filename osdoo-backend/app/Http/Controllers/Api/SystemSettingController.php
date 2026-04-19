<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SystemSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SystemSettingController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        if (!$this->isPlatformAdmin($request)) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized.',
            ], 403);
        }

        return response()->json([
            'success' => true,
            'settings' => $this->serializeSettings(SystemSetting::current()),
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        if (!$this->isPlatformAdmin($request)) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized.',
            ], 403);
        }

        $validated = $request->validate([
            'app_name' => ['required', 'string', 'max:255'],
            'support_email' => ['nullable', 'email', 'max:255'],
            'currency' => ['required', 'string', 'max:10'],
            'timezone' => ['required', 'timezone'],
        ]);

        $settings = SystemSetting::current();
        $settings->fill($validated);
        $settings->save();

        return response()->json([
            'success' => true,
            'message' => 'System settings saved successfully.',
            'settings' => $this->serializeSettings($settings),
        ]);
    }

    private function serializeSettings(SystemSetting $settings): array
    {
        return [
            'app_name' => $settings->app_name ?: 'Osdoo',
            'support_email' => $settings->support_email,
            'currency' => $settings->currency ?: 'USD',
            'timezone' => $settings->timezone ?: 'UTC',
        ];
    }

    private function isPlatformAdmin(Request $request): bool
    {
        $role = strtolower(str_replace('-', '_', (string) $request->user()?->role));

        return in_array($role, ['admin', 'super_admin'], true);
    }
}
