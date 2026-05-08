<?php

namespace App\Http\Controllers\Api;

use App\Support\PublicMediaStorage;
use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UploadController extends Controller
{
    public function image(Request $request): JsonResponse
    {
        $user = $request->user();
        $role = strtolower(str_replace('-', '_', (string) ($user?->role ?? '')));
        $allowedRoles = ['owner', 'restaurant_owner', 'admin', 'super_admin'];

        if (! in_array($role, $allowedRoles, true)) {
            return response()->json([
                'success' => false,
                'message' => 'You are not allowed to upload images.',
            ], 403);
        }

        $validated = $request->validate([
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp,gif', 'max:5120'],
            'folder' => ['nullable', 'string', 'max:80', 'regex:/^[A-Za-z0-9_\-\/]+$/'],
        ]);

        $folder = trim((string) ($validated['folder'] ?? 'uploads'), '/');
        $relativePath = app(PublicMediaStorage::class)->store(
            $request->file('image'),
            $folder ?: 'uploads'
        );

        return response()->json([
            'success' => true,
            'path' => ltrim((string) preg_replace('#^/storage/#', '', $relativePath), '/'),
            'url' => $relativePath,
            'absolute_url' => url($relativePath),
        ], 201);
    }
}
