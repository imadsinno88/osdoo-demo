<?php

namespace App\Support;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;

class PublicMediaStorage
{
    /**
     * Relative roots that belong on the public disk and should be stored as /storage/...
     *
     * @var string[]
     */
    private const PUBLIC_ROOTS = [
        'uploads',
        'platform',
        'restaurants',
        'categories',
        'items',
        'stories',
        'store-banners',
        'marketplace-categories',
        'payment-proofs',
        'logos',
        'covers',
        'banners',
    ];

    public function store(UploadedFile $file, string $folder = 'uploads'): string
    {
        $directory = trim(str_replace('\\', '/', $folder), '/');
        if ($directory === '') {
            $directory = 'uploads';
        }

        $relativePath = ltrim(str_replace('\\', '/', $file->store($directory, 'public')), '/');
        $this->ensurePubliclyReachable($relativePath);

        return '/storage/' . $relativePath;
    }

    public function normalizeForDatabase(mixed $value): string
    {
        $raw = trim((string) ($value ?? ''));
        if ($raw === '') {
            return '';
        }

        if (preg_match('#^/(https?://.+)$#i', $raw, $matches)) {
            $raw = $matches[1];
        }

        if (preg_match('#^https?://#i', $raw)) {
            $path = (string) parse_url($raw, PHP_URL_PATH);
            if (preg_match('#^/storage/(.+)$#', $path, $matches)) {
                return '/storage/' . ltrim($matches[1], '/');
            }

            return $raw;
        }

        if (str_starts_with($raw, '/storage/')) {
            return '/storage/' . ltrim(substr($raw, strlen('/storage/')), '/');
        }

        if (str_starts_with($raw, 'storage/')) {
            return '/storage/' . ltrim(substr($raw, strlen('storage/')), '/');
        }

        $relative = ltrim($raw, '/');
        if ($this->isKnownPublicRelativePath($relative)) {
            return '/storage/' . $relative;
        }

        return $raw;
    }

    public function publicUrl(mixed $value): ?string
    {
        $normalized = $this->normalizeForDatabase($value);
        if ($normalized === '') {
            return null;
        }

        $relativePath = $this->extractRelativePath($normalized);
        if ($relativePath !== null) {
            $this->ensurePubliclyReachable($relativePath);
        }

        return $normalized;
    }

    public function delete(mixed $value): void
    {
        $relativePath = $this->extractRelativePath($value);
        if ($relativePath === null) {
            return;
        }

        if (Storage::disk('public')->exists($relativePath)) {
            Storage::disk('public')->delete($relativePath);
        }

        $publicPath = public_path('storage/' . str_replace('/', DIRECTORY_SEPARATOR, $relativePath));
        if (is_file($publicPath)) {
            File::delete($publicPath);
        }
    }

    public function verify(?string $value = null): array
    {
        $publicStorage = public_path('storage');
        $diskRoot = Storage::disk('public')->path('');

        $relativePath = $this->extractRelativePath($value);
        $sourcePath = $relativePath !== null
            ? Storage::disk('public')->path($relativePath)
            : null;
        $mirrorPath = $relativePath !== null
            ? public_path('storage/' . str_replace('/', DIRECTORY_SEPARATOR, $relativePath))
            : null;

        return [
            'public_storage_path' => $publicStorage,
            'public_storage_exists' => file_exists($publicStorage),
            'public_storage_is_link' => is_link($publicStorage),
            'public_storage_realpath' => realpath($publicStorage) ?: null,
            'storage_disk_root' => $diskRoot,
            'storage_disk_realpath' => realpath($diskRoot) ?: null,
            'storage_link_resolves_to_public_disk' => $this->pathsMatch(realpath($publicStorage), realpath($diskRoot)),
            'relative_path' => $relativePath,
            'source_exists' => $sourcePath ? is_file($sourcePath) : null,
            'source_path' => $sourcePath,
            'mirror_exists' => $mirrorPath ? is_file($mirrorPath) : null,
            'mirror_path' => $mirrorPath,
            'public_value' => $value !== null ? $this->publicUrl($value) : null,
        ];
    }

    public function ensurePubliclyReachableFromValue(mixed $value): void
    {
        $relativePath = $this->extractRelativePath($value);
        if ($relativePath === null) {
            return;
        }

        $this->ensurePubliclyReachable($relativePath);
    }

    private function ensurePubliclyReachable(string $relativePath): void
    {
        $relative = ltrim(str_replace('\\', '/', $relativePath), '/');
        if ($relative === '') {
            return;
        }

        $source = Storage::disk('public')->path($relative);
        if (!is_file($source)) {
            return;
        }

        $target = public_path('storage/' . str_replace('/', DIRECTORY_SEPARATOR, $relative));
        File::ensureDirectoryExists(dirname($target));

        if (is_file($target)) {
            $sourceReal = realpath($source);
            $targetReal = realpath($target);
            if ($this->pathsMatch($sourceReal, $targetReal)) {
                return;
            }
        }

        File::copy($source, $target);
    }

    private function extractRelativePath(mixed $value): ?string
    {
        $normalized = $this->normalizeForDatabase($value);
        if ($normalized === '' || !str_starts_with($normalized, '/storage/')) {
            return null;
        }

        $relative = ltrim(substr($normalized, strlen('/storage/')), '/');

        return $relative === '' ? null : str_replace('\\', '/', $relative);
    }

    private function isKnownPublicRelativePath(string $value): bool
    {
        if ($value === '') {
            return false;
        }

        foreach (self::PUBLIC_ROOTS as $root) {
            if ($value === $root || str_starts_with($value, $root . '/')) {
                return true;
            }
        }

        return false;
    }

    private function pathsMatch(string|false|null $left, string|false|null $right): bool
    {
        if (!$left || !$right) {
            return false;
        }

        return strcasecmp($left, $right) === 0;
    }
}
