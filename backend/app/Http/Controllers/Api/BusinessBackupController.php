<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Restaurant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use ZipArchive;

class BusinessBackupController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $restaurantId = $this->ownerRestaurantId($request);
        if (! $restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context is required.',
            ], 422);
        }

        return response()->json([
            'success' => true,
            'backups' => $this->listBackups($restaurantId),
        ]);
    }

    public function create(Request $request): JsonResponse
    {
        $restaurantId = $this->ownerRestaurantId($request);
        if (! $restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context is required.',
            ], 422);
        }

        $validated = $request->validate([
            'include_images' => ['nullable', 'boolean'],
            'include_restaurant_folder' => ['nullable', 'boolean'],
        ]);

        $restaurant = Restaurant::query()->find($restaurantId);
        if (! $restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found.',
            ], 404);
        }

        if (! class_exists(ZipArchive::class)) {
            return response()->json([
                'success' => false,
                'message' => 'Backup archive support is not available on this server (ZipArchive missing).',
            ], 500);
        }

        $includeImages = (bool) ($validated['include_images'] ?? true);
        $includeRestaurantFolder = (bool) ($validated['include_restaurant_folder'] ?? false);
        $safeName = Str::slug((string) ($restaurant->name ?? "business-{$restaurantId}")) ?: "business-{$restaurantId}";
        $backupId = sprintf('business_%d_%s_%s', $restaurantId, $safeName, now()->format('Ymd_His'));
        $zipAbsolutePath = $this->backupAbsolutePath($restaurantId, $backupId);
        $this->ensureBackupDirectory($restaurantId);

        $snapshot = $this->buildSnapshot($restaurantId, $restaurant, $includeImages, $includeRestaurantFolder);
        try {
            $zip = new ZipArchive();
            if ($zip->open($zipAbsolutePath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unable to create business backup archive.',
                ], 500);
            }

            $zip->addFromString('snapshot.json', json_encode($snapshot, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
            foreach ($snapshot['meta']['image_files'] as $relativeStoragePath) {
                $absolute = $this->resolveStoredFileAbsolutePath($relativeStoragePath);
                if (is_file($absolute)) {
                    $zip->addFile($absolute, 'files/'.$relativeStoragePath);
                }
            }
            $zip->close();
        } catch (\Throwable $e) {
            Log::error('Business backup create failed.', [
                'restaurant_id' => $restaurantId,
                'path' => $zipAbsolutePath,
                'exception' => $e->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Unable to create business backup archive.',
            ], 500);
        }

        return response()->json([
            'success' => true,
            'message' => 'Business backup created successfully.',
            'backup' => $this->backupDescriptorFromFile($restaurantId, $zipAbsolutePath),
        ]);
    }

    public function restore(Request $request, string $id): JsonResponse
    {
        $restaurantId = $this->ownerRestaurantId($request);
        if (! $restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context is required.',
            ], 422);
        }

        $restaurant = Restaurant::query()->find($restaurantId);
        if (! $restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found.',
            ], 404);
        }

        $validated = $request->validate([
            'confirm' => ['required', 'accepted'],
            'confirmation_text' => ['required', 'string', 'max:255'],
        ]);
        if (! $this->hasStrongConfirmation($validated['confirmation_text'], $restaurant)) {
            return response()->json([
                'success' => false,
                'message' => 'Strong confirmation is required. Type RESET or your business name.',
            ], 422);
        }

        $backupFile = $this->resolveBackupFile($restaurantId, $id);
        if (! $backupFile) {
            return response()->json([
                'success' => false,
                'message' => 'Backup not found.',
            ], 404);
        }

        $snapshot = $this->readSnapshot($backupFile);
        if (! is_array($snapshot)) {
            return response()->json([
                'success' => false,
                'message' => 'Backup archive is invalid.',
            ], 422);
        }

        $backupRestaurantId = (int) ($snapshot['meta']['restaurant_id'] ?? 0);
        if ($backupRestaurantId !== (int) $restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'This backup does not belong to your business.',
            ], 403);
        }

        try {
            DB::transaction(function () use ($restaurantId, $snapshot) {
                $this->restoreSnapshotData($restaurantId, $snapshot);
            }, 1);
            $this->restoreSnapshotFiles($backupFile);
        } catch (\Throwable $e) {
            Log::error('Business backup restore failed.', [
                'restaurant_id' => $restaurantId,
                'backup_id' => $id,
                'exception' => $e->getMessage(),
            ]);
            return response()->json([
                'success' => false,
                'message' => 'Failed to restore this business backup file.',
            ], 500);
        }

        return response()->json([
            'success' => true,
            'message' => 'Business backup restored successfully.',
            'summary' => $this->snapshotSummary($snapshot),
        ]);
    }

    public function restoreUpload(Request $request): JsonResponse
    {
        $restaurantId = $this->ownerRestaurantId($request);
        if (! $restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context is required.',
            ], 422);
        }

        $restaurant = Restaurant::query()->find($restaurantId);
        if (! $restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found.',
            ], 404);
        }

        $validated = $request->validate([
            'confirm' => ['required', 'accepted'],
            'confirmation_text' => ['required', 'string', 'max:255'],
            'backup_file' => ['required', 'file', 'mimes:zip', 'max:51200'],
        ]);

        if (! class_exists(ZipArchive::class)) {
            return response()->json([
                'success' => false,
                'message' => 'Backup restore support is not available on this server (ZipArchive missing).',
            ], 500);
        }

        if (! $this->hasStrongConfirmation($validated['confirmation_text'], $restaurant)) {
            return response()->json([
                'success' => false,
                'message' => 'Strong confirmation is required. Type RESET or your business name.',
            ], 422);
        }

        $uploaded = $request->file('backup_file');
        if (! $uploaded) {
            return response()->json([
                'success' => false,
                'message' => 'Backup file is required.',
            ], 422);
        }

        $zipAbsolutePath = $uploaded->getRealPath();
        if (! is_string($zipAbsolutePath) || $zipAbsolutePath === '' || ! is_file($zipAbsolutePath)) {
            return response()->json([
                'success' => false,
                'message' => 'Uploaded backup file is invalid.',
            ], 422);
        }

        $snapshot = $this->readSnapshot($zipAbsolutePath);
        if (! is_array($snapshot)) {
            return response()->json([
                'success' => false,
                'message' => 'Backup archive is invalid.',
            ], 422);
        }

        $backupRestaurantId = (int) ($snapshot['meta']['restaurant_id'] ?? 0);
        if ($backupRestaurantId !== (int) $restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'This backup does not belong to your business.',
            ], 403);
        }

        try {
            DB::transaction(function () use ($restaurantId, $snapshot) {
                $this->restoreSnapshotData($restaurantId, $snapshot);
            }, 1);
            $this->restoreSnapshotFiles($zipAbsolutePath);
        } catch (\Throwable $e) {
            Log::error('Business backup restore upload failed.', [
                'restaurant_id' => $restaurantId,
                'exception' => $e->getMessage(),
            ]);
            return response()->json([
                'success' => false,
                'message' => 'Failed to restore backup file for this business.',
            ], 500);
        }

        return response()->json([
            'success' => true,
            'message' => 'Business backup restored successfully.',
            'summary' => $this->snapshotSummary($snapshot),
        ]);
    }

    public function download(Request $request, string $id)
    {
        $restaurantId = $this->ownerRestaurantId($request);
        if (! $restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context is required.',
            ], 422);
        }

        $backupFile = $this->resolveBackupFile($restaurantId, $id);
        if (! $backupFile) {
            return response()->json([
                'success' => false,
                'message' => 'Backup not found.',
            ], 404);
        }

        return response()->download($backupFile, basename($backupFile), [
            'Content-Type' => 'application/zip',
        ]);
    }

    public function delete(Request $request, string $id): JsonResponse
    {
        $restaurantId = $this->ownerRestaurantId($request);
        if (! $restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context is required.',
            ], 422);
        }

        $backupFile = $this->resolveBackupFile($restaurantId, $id);
        if (! $backupFile) {
            return response()->json([
                'success' => false,
                'message' => 'Backup not found.',
            ], 404);
        }

        try {
            File::delete($backupFile);
        } catch (\Throwable $e) {
            Log::error('Business backup delete failed.', [
                'restaurant_id' => $restaurantId,
                'file' => $backupFile,
                'exception' => $e->getMessage(),
            ]);
            return response()->json([
                'success' => false,
                'message' => 'Unable to delete backup file.',
            ], 500);
        }

        return response()->json([
            'success' => true,
            'message' => 'Backup deleted successfully.',
        ]);
    }

    public function updateSystem(Request $request): JsonResponse
    {
        $restaurantId = $this->ownerRestaurantId($request);
        if (! $restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context is required.',
            ], 422);
        }

        $restaurant = Restaurant::query()->find($restaurantId);
        if (! $restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found.',
            ], 404);
        }

        $validated = $request->validate([
            'reset_settings' => ['nullable', 'boolean'],
            'apply_default_theme' => ['nullable', 'boolean'],
            'reset_menu' => ['nullable', 'boolean'],
            'confirm' => ['required', 'accepted'],
            'confirmation_text' => ['required', 'string', 'max:255'],
        ]);

        if (! $this->hasStrongConfirmation($validated['confirmation_text'], $restaurant)) {
            return response()->json([
                'success' => false,
                'message' => 'Strong confirmation is required. Type RESET or your business name.',
            ], 422);
        }

        $resetSettings = (bool) ($validated['reset_settings'] ?? false);
        $applyDefaultTheme = (bool) ($validated['apply_default_theme'] ?? false);
        $resetMenu = (bool) ($validated['reset_menu'] ?? false);

        if (! $resetSettings && ! $applyDefaultTheme && ! $resetMenu) {
            return response()->json([
                'success' => false,
                'message' => 'Choose at least one update action.',
            ], 422);
        }

        DB::transaction(function () use ($restaurantId, $resetSettings, $applyDefaultTheme, $resetMenu) {
            if ($resetSettings) {
                DB::table('settings')->updateOrInsert(
                    ['restaurant_id' => $restaurantId],
                    [
                'restaurant_name' => DB::table('restaurants')->where('id', $restaurantId)->value('name'),
                        'currency' => 'USD',
                        'base_currency' => 'USD',
                        'secondary_currency' => 'LBP',
                        'show_secondary_currency' => false,
                        'exchange_rate' => null,
                        'delivery_fee' => 0,
                        'min_order' => 0,
                        'cash' => true,
                        'whish_money' => true,
                        'monty_pay' => false,
                        'accepts_orders' => true,
                        'enable_delivery' => true,
                        'enable_pickup' => true,
                        'enable_table_order' => true,
                        'is_open' => true,
                        'opening_time' => '08:00',
                        'closing_time' => '23:00',
                        'updated_at' => now(),
                        'created_at' => now(),
                    ]
                );
            }

            if ($applyDefaultTheme) {
                DB::table('restaurants')
                    ->where('id', $restaurantId)
                    ->update([
                        'menu_template' => 'modern',
                        'menu_primary_color' => '#14B8A6',
                        'menu_accent_color' => '#F97316',
                        'menu_style' => 'light',
                        'updated_at' => now(),
                    ]);
            }

            if ($resetMenu) {
                $itemIds = DB::table('items')->where('restaurant_id', $restaurantId)->pluck('id');
                $groupIds = DB::table('option_groups')->where('restaurant_id', $restaurantId)->pluck('id');

                if ($itemIds->isNotEmpty() || $groupIds->isNotEmpty()) {
                    DB::table('item_option_groups')
                        ->when($itemIds->isNotEmpty(), fn ($q) => $q->orWhereIn('item_id', $itemIds))
                        ->when($groupIds->isNotEmpty(), fn ($q) => $q->orWhereIn('group_id', $groupIds))
                        ->delete();
                }

                if ($groupIds->isNotEmpty()) {
                    DB::table('options')->whereIn('group_id', $groupIds)->delete();
                }

                DB::table('option_groups')->where('restaurant_id', $restaurantId)->delete();
                DB::table('items')->where('restaurant_id', $restaurantId)->delete();
                DB::table('categories')->where('restaurant_id', $restaurantId)->delete();
            }
        }, 1);

        return response()->json([
            'success' => true,
            'message' => 'Business system update applied successfully.',
        ]);
    }

    private function buildSnapshot(
        int $restaurantId,
        Restaurant $restaurant,
        bool $includeImages,
        bool $includeRestaurantFolder
    ): array {
        $categories = DB::table('categories')->where('restaurant_id', $restaurantId)->get()->map(fn ($r) => (array) $r)->all();
        $items = DB::table('items')->where('restaurant_id', $restaurantId)->get()->map(fn ($r) => (array) $r)->all();
        $groupRows = DB::table('option_groups')->where('restaurant_id', $restaurantId)->get();
        $groups = $groupRows->map(fn ($r) => (array) $r)->all();
        $groupIds = $groupRows->pluck('id');
        $options = $groupIds->isEmpty()
            ? []
            : DB::table('options')->whereIn('group_id', $groupIds)->get()->map(fn ($r) => (array) $r)->all();

        $itemIds = collect($items)->pluck('id')->filter()->values();
        $itemOptionGroups = ($itemIds->isEmpty() && $groupIds->isEmpty())
            ? []
            : DB::table('item_option_groups')
                ->when($itemIds->isNotEmpty(), fn ($q) => $q->orWhereIn('item_id', $itemIds))
                ->when($groupIds->isNotEmpty(), fn ($q) => $q->orWhereIn('group_id', $groupIds))
                ->get()
                ->map(fn ($r) => (array) $r)
                ->all();

        $customers = DB::table('customers')->where('restaurant_id', $restaurantId)->get()->map(fn ($r) => (array) $r)->all();
        $ordersRows = DB::table('orders')->where('restaurant_id', $restaurantId)->get();
        $orders = $ordersRows->map(fn ($r) => (array) $r)->all();
        $orderIds = $ordersRows->pluck('id');

        $orderItemsRows = $orderIds->isEmpty()
            ? collect()
            : DB::table('order_items')->whereIn('order_id', $orderIds)->get();
        $orderItems = $orderItemsRows->map(fn ($r) => (array) $r)->all();
        $orderItemIds = $orderItemsRows->pluck('id');

        $orderItemOptions = $orderItemIds->isEmpty()
            ? []
            : DB::table('order_item_options')->whereIn('order_item_id', $orderItemIds)->get()->map(fn ($r) => (array) $r)->all();

        $paymentTransactions = DB::table('payment_transactions')
            ->where('restaurant_id', $restaurantId)
            ->get()
            ->map(fn ($r) => (array) $r)
            ->all();

        $settingsRows = DB::table('settings')->where('restaurant_id', $restaurantId)->get()->map(fn ($r) => (array) $r)->all();

        $restaurantRow = DB::table('restaurants')->where('id', $restaurantId)->first();
        $snapshot = [
            'meta' => [
                'scope' => 'business',
                'restaurant_id' => $restaurantId,
                'restaurant_slug' => (string) ($restaurant->slug ?? ''),
                'restaurant_name' => (string) ($restaurant->name ?? ''),
                'created_at' => now()->toIso8601String(),
                'version' => 1,
                'include_images' => $includeImages,
                'include_restaurant_folder' => $includeRestaurantFolder,
                'image_files' => [],
            ],
            'restaurant' => $restaurantRow ? (array) $restaurantRow : [],
            'settings' => $settingsRows,
            'categories' => $categories,
            'items' => $items,
            'option_groups' => $groups,
            'options' => $options,
            'item_option_groups' => $itemOptionGroups,
            'customers' => $customers,
            'orders' => $orders,
            'order_items' => $orderItems,
            'order_item_options' => $orderItemOptions,
            'payment_transactions' => $paymentTransactions,
        ];

        if (! $includeImages) {
            return $snapshot;
        }

        $imageFiles = $this->collectImageFilesFromSnapshot($snapshot);
        if ($includeRestaurantFolder) {
            $imageFiles = array_values(array_unique(array_merge(
                $imageFiles,
                $this->collectRestaurantFolderFiles($restaurantId, (string) ($restaurant->slug ?? ''))
            )));
        }

        $snapshot['meta']['image_files'] = $imageFiles;

        return $snapshot;
    }

    private function collectImageFilesFromSnapshot(array $snapshot): array
    {
        $candidates = [];
        $fields = [
            ['restaurant', ['cover_image']],
            ['settings', ['logo', 'logo_url']],
            ['categories', ['image']],
            ['items', ['image']],
        ];

        foreach ($fields as [$bucket, $keys]) {
            $data = $snapshot[$bucket] ?? [];
            if ($bucket === 'restaurant') {
                $data = $data ? [$data] : [];
            }

            if (! is_array($data)) {
                continue;
            }

            foreach ($data as $row) {
                if (! is_array($row)) {
                    continue;
                }
                foreach ($keys as $key) {
                    $relative = $this->normalizeStorageRelativePath($row[$key] ?? null);
                    if ($relative && is_file($this->resolveStoredFileAbsolutePath($relative))) {
                        $candidates[] = $relative;
                    }
                }
            }
        }

        return array_values(array_unique($candidates));
    }

    private function collectRestaurantFolderFiles(int $restaurantId, string $restaurantSlug): array
    {
        $paths = [];
        $publicRoot = storage_path('app/public');
        $candidates = array_filter([
            "restaurants/{$restaurantId}",
            "restaurant_{$restaurantId}",
            "stores/{$restaurantId}",
            $restaurantSlug,
            $restaurantSlug !== '' ? "restaurants/{$restaurantSlug}" : null,
            $restaurantSlug !== '' ? "stores/{$restaurantSlug}" : null,
        ]);

        foreach ($candidates as $relativeDir) {
            $absoluteDir = $publicRoot.DIRECTORY_SEPARATOR.str_replace('/', DIRECTORY_SEPARATOR, $relativeDir);
            if (! is_dir($absoluteDir)) {
                continue;
            }
            $files = File::allFiles($absoluteDir);
            foreach ($files as $file) {
                $localRoot = rtrim(str_replace('\\', '/', Storage::disk('local')->path('')), '/').'/';
                $relative = str_replace('\\', '/', Str::after(str_replace('\\', '/', $file->getPathname()), $localRoot));
                if ($relative !== '' && is_file($this->resolveStoredFileAbsolutePath($relative))) {
                    $paths[] = $relative;
                }
            }
        }

        return array_values(array_unique($paths));
    }

    private function normalizeStorageRelativePath(mixed $value): ?string
    {
        $raw = trim((string) ($value ?? ''));
        if ($raw === '') {
            return null;
        }

        if (Str::contains($raw, '/storage/')) {
            $part = Str::after($raw, '/storage/');
            $part = ltrim($part, '/');
            if ($part !== '') {
                return 'public/'.$part;
            }
        }

        $normalized = ltrim(str_replace('\\', '/', $raw), '/');
        if (Str::startsWith($normalized, 'public/')) {
            return $normalized;
        }

        if (is_file($this->publicDiskAbsolutePath($normalized))) {
            return 'public/'.$normalized;
        }

        return null;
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

    private function restoreSnapshotData(int $restaurantId, array $snapshot): void
    {
        $this->toggleForeignKeyChecks(false);
        try {
            $orderIds = DB::table('orders')->where('restaurant_id', $restaurantId)->pluck('id');
            $orderItemIds = $orderIds->isEmpty()
                ? collect()
                : DB::table('order_items')->whereIn('order_id', $orderIds)->pluck('id');

            if ($orderItemIds->isNotEmpty()) {
                DB::table('order_item_options')->whereIn('order_item_id', $orderItemIds)->delete();
                DB::table('order_items')->whereIn('id', $orderItemIds)->delete();
            }

            if ($orderIds->isNotEmpty()) {
                DB::table('orders')->whereIn('id', $orderIds)->delete();
            }

            DB::table('payment_transactions')->where('restaurant_id', $restaurantId)->delete();
            DB::table('customers')->where('restaurant_id', $restaurantId)->delete();

            $itemIds = DB::table('items')->where('restaurant_id', $restaurantId)->pluck('id');
            $groupIds = DB::table('option_groups')->where('restaurant_id', $restaurantId)->pluck('id');
            if ($itemIds->isNotEmpty() || $groupIds->isNotEmpty()) {
                DB::table('item_option_groups')
                    ->when($itemIds->isNotEmpty(), fn ($q) => $q->orWhereIn('item_id', $itemIds))
                    ->when($groupIds->isNotEmpty(), fn ($q) => $q->orWhereIn('group_id', $groupIds))
                    ->delete();
            }
            if ($groupIds->isNotEmpty()) {
                DB::table('options')->whereIn('group_id', $groupIds)->delete();
            }
            DB::table('option_groups')->where('restaurant_id', $restaurantId)->delete();
            DB::table('items')->where('restaurant_id', $restaurantId)->delete();
            DB::table('categories')->where('restaurant_id', $restaurantId)->delete();
            DB::table('settings')->where('restaurant_id', $restaurantId)->delete();

            $restaurantData = (array) ($snapshot['restaurant'] ?? []);
            if (! empty($restaurantData)) {
                $fillable = (new Restaurant())->getFillable();
                $allowed = array_intersect_key($restaurantData, array_flip($fillable));
                $allowed['updated_at'] = now();
                DB::table('restaurants')->where('id', $restaurantId)->update($allowed);
            }

            $this->insertRows('categories', $snapshot['categories'] ?? []);
            $this->insertRows('items', $snapshot['items'] ?? []);
            $this->insertRows('option_groups', $snapshot['option_groups'] ?? []);
            $this->insertRows('options', $snapshot['options'] ?? []);
            $this->insertRows('item_option_groups', $snapshot['item_option_groups'] ?? []);
            $this->insertRows('customers', $snapshot['customers'] ?? []);
            $this->insertRows('orders', $snapshot['orders'] ?? []);
            $this->insertRows('order_items', $snapshot['order_items'] ?? []);
            $this->insertRows('order_item_options', $snapshot['order_item_options'] ?? []);
            $this->insertRows('payment_transactions', $snapshot['payment_transactions'] ?? []);
            $this->insertRows('settings', $snapshot['settings'] ?? []);
        } finally {
            $this->toggleForeignKeyChecks(true);
        }
    }

    private function restoreSnapshotFiles(string $zipAbsolutePath): void
    {
        $zip = new ZipArchive();
        if ($zip->open($zipAbsolutePath) !== true) {
            return;
        }

        for ($i = 0; $i < $zip->numFiles; $i++) {
            $entryName = $zip->getNameIndex($i);
            if (! is_string($entryName)) {
                continue;
            }
            if (! Str::startsWith($entryName, 'files/')) {
                continue;
            }

            $relative = str_replace('\\', '/', Str::after($entryName, 'files/'));
            $relative = ltrim($relative, '/');
            if ($relative === '' || Str::contains($relative, '..')) {
                continue;
            }

            $content = $zip->getFromIndex($i);
            if (! is_string($content)) {
                continue;
            }

            $this->writeStoredRelativeFile($relative, $content);
        }

        $zip->close();
    }

    private function insertRows(string $table, array $rows): void
    {
        if (empty($rows)) {
            return;
        }

        foreach (array_chunk($rows, 500) as $chunk) {
            DB::table($table)->insert(array_map(fn ($row) => (array) $row, $chunk));
        }
    }

    private function toggleForeignKeyChecks(bool $enabled): void
    {
        try {
            DB::statement('SET FOREIGN_KEY_CHECKS=' . ($enabled ? '1' : '0'));
        } catch (\Throwable $e) {
            // No-op for unsupported drivers.
        }
    }

    private function listBackups(int $restaurantId): array
    {
        $dir = $this->backupDirectoryAbsolutePath($restaurantId);
        if (! is_dir($dir)) {
            return [];
        }

        $files = collect(File::files($dir))
            ->filter(fn ($file) => Str::endsWith(strtolower($file->getFilename()), '.zip'))
            ->sortByDesc(fn ($file) => $file->getMTime())
            ->values();

        return $files->map(fn ($file) => $this->backupDescriptorFromFile($restaurantId, $file->getPathname()))->all();
    }

    private function backupDescriptorFromFile(int $restaurantId, string $absolutePath): array
    {
        $filename = basename($absolutePath);
        $id = Str::replaceLast('.zip', '', $filename);

        return [
            'id' => $id,
            'filename' => $filename,
            'restaurant_id' => $restaurantId,
            'size_bytes' => (int) (is_file($absolutePath) ? filesize($absolutePath) : 0),
            'created_at' => is_file($absolutePath)
                ? Carbon::createFromTimestamp(filemtime($absolutePath))->toIso8601String()
                : null,
            'download_url' => "/api/business/backups/download/{$id}",
        ];
    }

    private function resolveBackupFile(int $restaurantId, string $id): ?string
    {
        $safe = preg_replace('/[^A-Za-z0-9_\-]/', '', (string) $id);
        if ($safe === '') {
            return null;
        }

        $absolute = $this->backupAbsolutePath($restaurantId, $safe);
        if (! is_file($absolute)) {
            return null;
        }

        return $absolute;
    }

    private function ownerRestaurantId(Request $request): ?int
    {
        $user = $request->user();
        if (! $user) {
            return null;
        }

        $role = strtolower(str_replace('-', '_', (string) $user->role));
        if ($role !== 'owner') {
            return null;
        }

        return $user->restaurant_id ? (int) $user->restaurant_id : null;
    }

    private function hasStrongConfirmation(string $value, Restaurant $restaurant): bool
    {
        $typed = strtolower(trim($value));
        if ($typed === 'reset') {
            return true;
        }

        $name = strtolower(trim((string) ($restaurant->name ?? '')));
        return $name !== '' && $typed === $name;
    }

    private function snapshotSummary(array $snapshot): array
    {
        return [
            'restaurant_id' => (int) ($snapshot['meta']['restaurant_id'] ?? 0),
            'categories' => count((array) ($snapshot['categories'] ?? [])),
            'items' => count((array) ($snapshot['items'] ?? [])),
            'option_groups' => count((array) ($snapshot['option_groups'] ?? [])),
            'options' => count((array) ($snapshot['options'] ?? [])),
            'customers' => count((array) ($snapshot['customers'] ?? [])),
            'orders' => count((array) ($snapshot['orders'] ?? [])),
            'order_items' => count((array) ($snapshot['order_items'] ?? [])),
            'payment_transactions' => count((array) ($snapshot['payment_transactions'] ?? [])),
            'settings_rows' => count((array) ($snapshot['settings'] ?? [])),
        ];
    }

    private function ensureBackupDirectory(int $restaurantId): void
    {
        $dir = $this->backupDirectoryAbsolutePath($restaurantId);
        if (! is_dir($dir)) {
            File::makeDirectory($dir, 0755, true, true);
        }
    }

    private function backupDirectoryAbsolutePath(int $restaurantId): string
    {
        return rtrim(Storage::disk('local')->path("backups/business_{$restaurantId}"), DIRECTORY_SEPARATOR);
    }

    private function backupAbsolutePath(int $restaurantId, string $id): string
    {
        return $this->backupDirectoryAbsolutePath($restaurantId).DIRECTORY_SEPARATOR.$id.'.zip';
    }

    private function localDiskAbsolutePath(string $relativePath): string
    {
        return Storage::disk('local')->path(ltrim(str_replace('\\', '/', $relativePath), '/'));
    }

    private function publicDiskAbsolutePath(string $relativePath): string
    {
        return Storage::disk('public')->path(ltrim(str_replace('\\', '/', $relativePath), '/'));
    }

    private function resolveStoredFileAbsolutePath(string $relativePath): string
    {
        $relative = ltrim(str_replace('\\', '/', $relativePath), '/');
        if (Str::startsWith($relative, 'public/')) {
            $publicRelative = ltrim(Str::after($relative, 'public/'), '/');
            $publicPath = $this->publicDiskAbsolutePath($publicRelative);
            if (is_file($publicPath)) {
                return $publicPath;
            }
        }

        $localPath = $this->localDiskAbsolutePath($relative);
        if (is_file($localPath)) {
            return $localPath;
        }

        return storage_path('app/'.str_replace('/', DIRECTORY_SEPARATOR, $relative));
    }

    private function writeStoredRelativeFile(string $relativePath, string $content): void
    {
        $relative = ltrim(str_replace('\\', '/', $relativePath), '/');
        if (Str::startsWith($relative, 'public/')) {
            $publicRelative = ltrim(Str::after($relative, 'public/'), '/');
            $dir = dirname($publicRelative);
            Storage::disk('public')->makeDirectory($dir === '.' ? '' : $dir);
            Storage::disk('public')->put($publicRelative, $content);
            return;
        }

        $dir = dirname($relative);
        Storage::disk('local')->makeDirectory($dir === '.' ? '' : $dir);
        Storage::disk('local')->put($relative, $content);
    }
}
