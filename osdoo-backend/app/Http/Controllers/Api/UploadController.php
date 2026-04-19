<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class UploadController extends Controller
{
    public function image(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp,gif', 'max:5120'],
            'folder' => ['nullable', 'string', 'max:80', 'regex:/^[A-Za-z0-9_\-\/]+$/'],
        ]);

        $folder = trim((string) ($validated['folder'] ?? 'uploads'), '/');
        $path = $request->file('image')->store($folder ?: 'uploads', 'public');
        $url = url(Storage::disk('public')->url($path));

        return response()->json([
            'success' => true,
            'path' => $path,
            'url' => $url,
        ], 201);
    }
}
