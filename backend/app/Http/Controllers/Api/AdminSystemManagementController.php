<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PlatformSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use ZipArchive;

class AdminSystemManagementController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'backups' => $this->listBackups(),
        ]);
    }

    public function createBackup(): JsonResponse
    {
        $backupId = 'platform_'.now()->format('Ymd_His');
        $relativeDir = 'backups/platform';
        Storage::disk('local')->makeDirectory($relativeDir);
        $zipRelativePath = "{$relativeDir}/{$backupId}.zip";
        $zipAbsolutePath = storage_path('app/'.$zipRelativePath);

        $snapshot = [
            'meta' => [
                'scope' => 'platform',
                'created_at' => now()->toIso8601String(),
                'version' => 1,
                'table_order' => $this->tableListing(),
            ],
            'database' => $this->databaseSnapshot(),
        ];

        $zip = new ZipArchive();
        if ($zip->open($zipAbsolutePath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            return response()->json([
                'success' => false,
                'message' => 'Unable to create platform backup archive.',
            ], 500);
        }

        $zip->addFromString('snapshot.json', json_encode($snapshot, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
        foreach ($this->storageAppFiles() as $relativePath) {
            $absolute = storage_path('app/'.$relativePath);
            if (is_file($absolute)) {
                $zip->addFile($absolute, 'files/'.$relativePath);
            }
        }
        $zip->close();

        return response()->json([
            'success' => true,
            'message' => 'Platform backup created successfully.',
            'backup' => $this->backupDescriptorFromFile($zipAbsolutePath),
        ]);
    }

    public function restoreBackup(Request $request, string $id): JsonResponse
    {
        $request->validate([
            'confirm' => ['required', 'accepted'],
        ]);

        $backupFile = $this->resolveBackupFile($id);
        if (! $backupFile) {
            return response()->json([
                'success' => false,
                'message' => 'Backup not found.',
            ], 404);
        }

        $snapshot = $this->readSnapshot($backupFile);
        if (! is_array($snapshot) || ! is_array($snapshot['database'] ?? null)) {
            return response()->json([
                'success' => false,
                'message' => 'Backup archive is invalid.',
            ], 422);
        }

        $settings = PlatformSetting::current();
        $settings->maintenance_enabled = true;
        $settings->save();

        try {
            DB::transaction(function () use ($snapshot) {
                $this->restoreDatabaseSnapshot($snapshot);
            }, 1);

            $this->restoreStorageFiles($backupFile);
            Artisan::call('optimize:clear');

            $latest = PlatformSetting::current();
            $latest->maintenance_enabled = false;
            $latest->save();
        } catch (\Throwable $e) {
            try {
                $latest = PlatformSetting::current();
                $latest->maintenance_enabled = false;
                $latest->save();
            } catch (\Throwable $nested) {
                // no-op
            }

            return response()->json([
                'success' => false,
                'message' => 'Platform restore failed.',
                'error' => $e->getMessage(),
            ], 500);
        }

        return response()->json([
            'success' => true,
            'message' => 'Platform backup restored successfully.',
        ]);
    }

    public function updateSystem(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'update_zip' => ['required', 'file', 'mimes:zip'],
            'confirm' => ['required', 'accepted'],
        ]);
        unset($validated);

        $uploaded = $request->file('update_zip');
        if (! $uploaded) {
            return response()->json([
                'success' => false,
                'message' => 'Update package is required.',
            ], 422);
        }

        $tempRoot = storage_path('app/temp/system_update_'.Str::uuid()->toString());
        File::ensureDirectoryExists($tempRoot);

        $zip = new ZipArchive();
        if ($zip->open($uploaded->getRealPath()) !== true) {
            return response()->json([
                'success' => false,
                'message' => 'Unable to read update package.',
            ], 422);
        }

        for ($i = 0; $i < $zip->numFiles; $i++) {
            $entry = $zip->getNameIndex($i);
            if (! is_string($entry)) {
                continue;
            }
            $normalized = str_replace('\\', '/', $entry);
            if ($normalized === '' || Str::contains($normalized, '..') || Str::startsWith($normalized, '/')) {
                $zip->close();
                File::deleteDirectory($tempRoot);

                return response()->json([
                    'success' => false,
                    'message' => 'Update package contains unsafe paths.',
                ], 422);
            }
        }

        $zip->extractTo($tempRoot);
        $zip->close();

        $copiedFiles = 0;
        foreach (File::allFiles($tempRoot) as $file) {
            $relative = str_replace('\\', '/', Str::after($file->getPathname(), $tempRoot.DIRECTORY_SEPARATOR));
            $relative = ltrim($relative, '/');
            if ($relative === '' || Str::contains($relative, '..') || $this->shouldSkipUpdatePath($relative)) {
                continue;
            }

            $target = base_path($relative);
            File::ensureDirectoryExists(dirname($target));
            File::copy($file->getPathname(), $target);
            $copiedFiles++;
        }

        File::deleteDirectory($tempRoot);

        try {
            Artisan::call('migrate', ['--force' => true]);
            Artisan::call('optimize:clear');
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'Update package extracted but migration/cache steps failed.',
                'error' => $e->getMessage(),
            ], 500);
        }

        return response()->json([
            'success' => true,
            'message' => 'System update applied successfully.',
            'files_copied' => $copiedFiles,
        ]);
    }

    private function listBackups(): array
    {
        $dir = storage_path('app/backups/platform');
        if (! is_dir($dir)) {
            return [];
        }

        return collect(File::files($dir))
            ->filter(fn ($file) => Str::endsWith(strtolower($file->getFilename()), '.zip'))
            ->sortByDesc(fn ($file) => $file->getMTime())
            ->map(fn ($file) => $this->backupDescriptorFromFile($file->getPathname()))
            ->values()
            ->all();
    }

    private function backupDescriptorFromFile(string $absolutePath): array
    {
        $filename = basename($absolutePath);
        $id = Str::replaceLast('.zip', '', $filename);

        return [
            'id' => $id,
            'filename' => $filename,
            'size_bytes' => (int) (is_file($absolutePath) ? filesize($absolutePath) : 0),
            'created_at' => is_file($absolutePath)
                ? Carbon::createFromTimestamp(filemtime($absolutePath))->toIso8601String()
                : null,
        ];
    }

    private function resolveBackupFile(string $id): ?string
    {
        $safe = preg_replace('/[^A-Za-z0-9_\-]/', '', (string) $id);
        if ($safe === '') {
            return null;
        }

        $absolute = storage_path("app/backups/platform/{$safe}.zip");
        return is_file($absolute) ? $absolute : null;
    }

    private function tableListing(): array
    {
        try {
            return Schema::getTableListing();
        } catch (\Throwable $e) {
            return [];
        }
    }

    private function databaseSnapshot(): array
    {
        $tables = $this->tableListing();
        $snapshot = [];
        foreach ($tables as $table) {
            try {
                $snapshot[$table] = DB::table($table)->get()->map(fn ($row) => (array) $row)->all();
            } catch (\Throwable $e) {
                $snapshot[$table] = [];
            }
        }

        return $snapshot;
    }

    private function storageAppFiles(): array
    {
        $root = storage_path('app');
        if (! is_dir($root)) {
            return [];
        }

        $allFiles = File::allFiles($root);
        $paths = [];
        foreach ($allFiles as $file) {
            $relative = str_replace('\\', '/', Str::after($file->getPathname(), $root.DIRECTORY_SEPARATOR));
            $relative = ltrim($relative, '/');
            if ($relative === '' || Str::startsWith($relative, 'backups/')) {
                continue;
            }
            $paths[] = $relative;
        }

        return array_values(array_unique($paths));
    }

    private function readSnapshot(string $zipAbsolutePath): ?array
    {
        $zip = new ZipArchive();
        if ($zip->open($zipAbsolutePath) !== true) {
            return null;
        }
        $json = $zip->getFromName('snapshot.json');
        $zip->close();

        if (! is_string($json) || trim($json) === '') {
            return null;
        }

        $decoded = json_decode($json, true);
        return is_array($decoded) ? $decoded : null;
    }

    private function restoreDatabaseSnapshot(array $snapshot): void
    {
        $database = (array) ($snapshot['database'] ?? []);
        $tableOrder = array_values(array_filter((array) ($snapshot['meta']['table_order'] ?? array_keys($database))));
        if (empty($tableOrder)) {
            $tableOrder = array_keys($database);
        }

        $this->toggleForeignKeyChecks(false);
        try {
            foreach (array_reverse($tableOrder) as $table) {
                if (! Schema::hasTable($table)) {
                    continue;
                }
                DB::table($table)->delete();
            }

            foreach ($tableOrder as $table) {
                if (! Schema::hasTable($table)) {
                    continue;
                }
                $rows = (array) ($database[$table] ?? []);
                if (empty($rows)) {
                    continue;
                }
                foreach (array_chunk($rows, 400) as $chunk) {
                    DB::table($table)->insert(array_map(fn ($row) => (array) $row, $chunk));
                }
            }
        } finally {
            $this->toggleForeignKeyChecks(true);
        }
    }

    private function restoreStorageFiles(string $zipAbsolutePath): void
    {
        $storageRoot = storage_path('app');
        File::ensureDirectoryExists($storageRoot);

        foreach (File::directories($storageRoot) as $dir) {
            if (basename($dir) === 'backups') {
                continue;
            }
            File::deleteDirectory($dir);
        }
        foreach (File::files($storageRoot) as $file) {
            if (strtolower($file->getFilename()) === '.gitignore') {
                continue;
            }
            @unlink($file->getPathname());
        }

        $zip = new ZipArchive();
        if ($zip->open($zipAbsolutePath) !== true) {
            return;
        }

        for ($i = 0; $i < $zip->numFiles; $i++) {
            $entry = $zip->getNameIndex($i);
            if (! is_string($entry) || ! Str::startsWith($entry, 'files/')) {
                continue;
            }
            $relative = ltrim(str_replace('\\', '/', Str::after($entry, 'files/')), '/');
            if ($relative === '' || Str::contains($relative, '..')) {
                continue;
            }

            $content = $zip->getFromIndex($i);
            if (! is_string($content)) {
                continue;
            }

            Storage::disk('local')->makeDirectory(dirname($relative));
            Storage::disk('local')->put($relative, $content);
        }

        $zip->close();
    }

    private function toggleForeignKeyChecks(bool $enabled): void
    {
        try {
            DB::statement('SET FOREIGN_KEY_CHECKS=' . ($enabled ? '1' : '0'));
        } catch (\Throwable $e) {
            // no-op for non-MySQL drivers
        }
    }

    private function shouldSkipUpdatePath(string $relative): bool
    {
        $normalized = ltrim(str_replace('\\', '/', $relative), '/');
        $blockedPrefixes = [
            '.git/',
            'node_modules/',
            'vendor/',
            'storage/',
        ];

        foreach ($blockedPrefixes as $prefix) {
            if (Str::startsWith($normalized, $prefix)) {
                return true;
            }
        }

        return in_array($normalized, ['.env', '.env.example'], true);
    }
}
