<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Customer;
use App\Models\Item;
use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Models\Restaurant;
use App\Models\Setting;
use App\Services\PlanEnforcement;
use App\Support\ResolvesCurrency;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class BusinessDataController extends Controller
{
    use ResolvesCurrency;

    private const IMPORT_MAX_ROWS = 5000;

    public function exportItems(Request $request)
    {
        $restaurantId = $this->ownerRestaurantId($request);
        if (! $restaurantId) {
            return $this->unauthorizedRestaurantContext();
        }

        $rows = Item::query()
            ->where('restaurant_id', $restaurantId)
            ->orderBy('id')
            ->get([
                'id',
                'name',
                'description',
                'price',
                'category_id',
                'image',
                'is_available',
            ])
            ->map(fn (Item $item) => [
                'id' => (int) $item->id,
                'name' => (string) ($item->name ?? ''),
                'description' => (string) ($item->description ?? ''),
                'price' => (float) ($item->price ?? 0),
                'category_id' => $item->category_id ? (int) $item->category_id : null,
                'image' => (string) ($item->image ?? ''),
                'is_available' => (bool) $item->is_available,
            ])
            ->values()
            ->all();

        return $this->exportDownload($request, 'items', $rows);
    }

    public function exportCategories(Request $request)
    {
        $restaurantId = $this->ownerRestaurantId($request);
        if (! $restaurantId) {
            return $this->unauthorizedRestaurantContext();
        }

        $rows = Category::query()
            ->where('restaurant_id', $restaurantId)
            ->orderBy('id')
            ->get(['id', 'name', 'image', 'is_active'])
            ->map(fn (Category $category) => [
                'id' => (int) $category->id,
                'name' => (string) ($category->name ?? ''),
                'image' => (string) ($category->image ?? ''),
                'is_active' => (bool) $category->is_active,
            ])
            ->values()
            ->all();

        return $this->exportDownload($request, 'categories', $rows);
    }

    public function exportCustomers(Request $request)
    {
        $restaurantId = $this->ownerRestaurantId($request);
        if (! $restaurantId) {
            return $this->unauthorizedRestaurantContext();
        }

        $rows = Customer::query()
            ->where('restaurant_id', $restaurantId)
            ->orderBy('id')
            ->get([
                'id',
                'name',
                'phone',
                'email',
                'total_orders',
                'total_spent',
            ])
            ->map(fn (Customer $customer) => [
                'id' => (int) $customer->id,
                'name' => (string) ($customer->name ?? ''),
                'phone' => (string) ($customer->phone ?? ''),
                'email' => (string) ($customer->email ?? ''),
                'total_orders' => (int) ($customer->total_orders ?? 0),
                'total_spent' => (float) ($customer->total_spent ?? 0),
            ])
            ->values()
            ->all();

        return $this->exportDownload($request, 'customers', $rows);
    }

    public function exportSettings(Request $request)
    {
        $restaurantId = $this->ownerRestaurantId($request);
        if (! $restaurantId) {
            return $this->unauthorizedRestaurantContext();
        }

        $restaurant = Restaurant::query()->find($restaurantId);
        $settings = Setting::query()->where('restaurant_id', $restaurantId)->first();

        $payload = [
            'business' => [
                'restaurant_id' => $restaurantId,
                'name' => (string) ($restaurant?->name ?? ''),
                'email' => (string) ($restaurant?->email ?? ''),
                'phone' => (string) ($restaurant?->phone ?? ''),
                'cover_image' => (string) ($restaurant?->cover_image ?? ''),
                'menu_template' => (string) ($restaurant?->menu_template ?? 'modern'),
                'menu_primary_color' => (string) ($restaurant?->menu_primary_color ?? '#14B8A6'),
                'menu_accent_color' => (string) ($restaurant?->menu_accent_color ?? '#F97316'),
                'menu_style' => (string) ($restaurant?->menu_style ?? 'light'),
                'instagram' => (string) ($restaurant?->instagram ?? ''),
                'facebook' => (string) ($restaurant?->facebook ?? ''),
                'tiktok' => (string) ($restaurant?->tiktok ?? ''),
                'website' => (string) ($restaurant?->website ?? ''),
                'google_maps_link' => (string) ($restaurant?->google_maps_link ?? ''),
                'store_lat' => $this->nullableFloat($restaurant?->store_lat ?? null),
                'store_lng' => $this->nullableFloat($restaurant?->store_lng ?? null),
            ],
            'settings' => $settings ? [
                'restaurant_name' => (string) ($settings->restaurant_name ?? ''),
                'logo' => (string) ($settings->logo ?? ''),
                'address' => (string) ($settings->address ?? ''),
                'currency' => (string) ($settings->currency ?? ''),
                'base_currency' => (string) ($settings->base_currency ?? ''),
                'secondary_currency' => (string) ($settings->secondary_currency ?? ''),
                'show_secondary_currency' => (bool) ($settings->show_secondary_currency ?? false),
                'exchange_rate' => $this->nullableFloat($settings->exchange_rate ?? null),
                'delivery_fee' => (float) ($settings->delivery_fee ?? 0),
                'delivery_price_per_km' => $this->nullableFloat($settings->delivery_price_per_km ?? null),
                'minimum_delivery_fee' => $this->nullableFloat($settings->minimum_delivery_fee ?? null),
                'max_delivery_distance_km' => $this->nullableFloat($settings->max_delivery_distance_km ?? null),
                'delivery_zones' => is_array($settings->delivery_zones) ? $settings->delivery_zones : [],
                'min_order' => (float) ($settings->min_order ?? 0),
                'cash' => (bool) ($settings->cash ?? false),
                'whish_money' => (bool) ($settings->whish_money ?? false),
                'monty_pay' => (bool) ($settings->monty_pay ?? false),
                'accepts_orders' => (bool) ($settings->accepts_orders ?? true),
                'enable_delivery' => (bool) ($settings->enable_delivery ?? true),
                'enable_pickup' => (bool) ($settings->enable_pickup ?? true),
                'enable_table_order' => (bool) ($settings->enable_table_order ?? true),
                'is_open' => (bool) ($settings->is_open ?? true),
                'opening_time' => (string) ($settings->opening_time ?? ''),
                'closing_time' => (string) ($settings->closing_time ?? ''),
            ] : [],
        ];

        return $this->exportDownload($request, 'settings', [$payload], true);
    }

    public function importItems(Request $request): JsonResponse
    {
        $restaurantId = $this->ownerRestaurantId($request);
        if (! $restaurantId) {
            return $this->unauthorizedRestaurantContext();
        }

        [$rows, $mode] = $this->parseImportRows($request);
        if (is_string($rows)) {
            return response()->json([
                'success' => false,
                'message' => $rows,
            ], 422);
        }

        $created = 0;
        $updated = 0;
        $skipped = 0;
        $errors = [];
        $seenKeys = [];

        foreach ($rows as $index => $row) {
            $line = $index + 1;
            $name = trim((string) ($row['name'] ?? ''));
            if ($name === '') {
                $errors[] = ['line' => $line, 'error' => 'Missing required name field.'];
                continue;
            }

            $dupeKey = strtolower($name).'|'.trim((string) ($row['id'] ?? ''));
            if (isset($seenKeys[$dupeKey])) {
                $errors[] = ['line' => $line, 'error' => 'Duplicate row detected in uploaded file.'];
                continue;
            }
            $seenKeys[$dupeKey] = true;

            $price = is_numeric($row['price'] ?? null) ? (float) $row['price'] : null;
            if ($price === null) {
                $errors[] = ['line' => $line, 'error' => 'Invalid price value.'];
                continue;
            }

            $categoryId = $row['category_id'] ?? null;
            if ($categoryId !== null && $categoryId !== '' && ! Category::query()->where('restaurant_id', $restaurantId)->where('id', $categoryId)->exists()) {
                $errors[] = ['line' => $line, 'error' => 'category_id does not belong to this business.'];
                continue;
            }

            try {
                DB::transaction(function () use (
                    $restaurantId,
                    $mode,
                    $row,
                    $name,
                    $price,
                    $categoryId,
                    &$created,
                    &$updated,
                    &$skipped
                ) {
                    $existing = null;
                    if (! empty($row['id'])) {
                        $existing = Item::query()
                            ->where('restaurant_id', $restaurantId)
                            ->where('id', (int) $row['id'])
                            ->first();
                    }
                    if (! $existing) {
                        $existing = Item::query()
                            ->where('restaurant_id', $restaurantId)
                            ->whereRaw('LOWER(name) = ?', [strtolower($name)])
                            ->first();
                    }

                    if ($existing && $mode === 'append') {
                        $skipped++;
                        return;
                    }

                    $payload = [
                        'restaurant_id' => $restaurantId,
                        'name' => $name,
                        'description' => (string) ($row['description'] ?? ''),
                        'price' => $price,
                        'category_id' => ($categoryId !== null && $categoryId !== '') ? (int) $categoryId : null,
                        'image' => (string) ($row['image'] ?? ''),
                        'is_available' => $this->toBool($row['is_available'] ?? true),
                    ];

                    if ($existing) {
                        $existing->update($payload);
                        $updated++;
                    } else {
                        Item::query()->create($payload);
                        $created++;
                    }
                }, 1);
            } catch (\Throwable $e) {
                $errors[] = ['line' => $line, 'error' => $e->getMessage()];
            }
        }

        return response()->json([
            'success' => true,
            'mode' => $mode,
            'summary' => [
                'total_rows' => count($rows),
                'created' => $created,
                'updated' => $updated,
                'skipped' => $skipped,
                'failed' => count($errors),
            ],
            'errors' => $errors,
        ]);
    }

    public function importCategories(Request $request): JsonResponse
    {
        $restaurantId = $this->ownerRestaurantId($request);
        if (! $restaurantId) {
            return $this->unauthorizedRestaurantContext();
        }

        [$rows, $mode] = $this->parseImportRows($request);
        if (is_string($rows)) {
            return response()->json([
                'success' => false,
                'message' => $rows,
            ], 422);
        }

        $created = 0;
        $updated = 0;
        $skipped = 0;
        $errors = [];
        $seenNames = [];

        foreach ($rows as $index => $row) {
            $line = $index + 1;
            $name = trim((string) ($row['name'] ?? ''));
            if ($name === '') {
                $errors[] = ['line' => $line, 'error' => 'Missing required name field.'];
                continue;
            }
            $key = strtolower($name).'|'.trim((string) ($row['id'] ?? ''));
            if (isset($seenNames[$key])) {
                $errors[] = ['line' => $line, 'error' => 'Duplicate row detected in uploaded file.'];
                continue;
            }
            $seenNames[$key] = true;

            try {
                DB::transaction(function () use ($restaurantId, $mode, $row, $name, &$created, &$updated, &$skipped) {
                    $existing = null;
                    if (! empty($row['id'])) {
                        $existing = Category::query()
                            ->where('restaurant_id', $restaurantId)
                            ->where('id', (int) $row['id'])
                            ->first();
                    }
                    if (! $existing) {
                        $existing = Category::query()
                            ->where('restaurant_id', $restaurantId)
                            ->whereRaw('LOWER(name) = ?', [strtolower($name)])
                            ->first();
                    }

                    if ($existing && $mode === 'append') {
                        $skipped++;
                        return;
                    }

                    $payload = [
                        'restaurant_id' => $restaurantId,
                        'name' => $name,
                        'image' => (string) ($row['image'] ?? ''),
                        'is_active' => $this->toBool($row['is_active'] ?? true),
                    ];

                    if ($existing) {
                        $existing->update($payload);
                        $updated++;
                    } else {
                        Category::query()->create($payload);
                        $created++;
                    }
                }, 1);
            } catch (\Throwable $e) {
                $errors[] = ['line' => $line, 'error' => $e->getMessage()];
            }
        }

        return response()->json([
            'success' => true,
            'mode' => $mode,
            'summary' => [
                'total_rows' => count($rows),
                'created' => $created,
                'updated' => $updated,
                'skipped' => $skipped,
                'failed' => count($errors),
            ],
            'errors' => $errors,
        ]);
    }

    public function importCustomers(Request $request): JsonResponse
    {
        $restaurantId = $this->ownerRestaurantId($request);
        if (! $restaurantId) {
            return $this->unauthorizedRestaurantContext();
        }

        [$rows, $mode] = $this->parseImportRows($request);
        if (is_string($rows)) {
            return response()->json([
                'success' => false,
                'message' => $rows,
            ], 422);
        }

        $created = 0;
        $updated = 0;
        $skipped = 0;
        $errors = [];

        foreach ($rows as $index => $row) {
            $line = $index + 1;
            $name = trim((string) ($row['name'] ?? ''));
            if ($name === '') {
                $errors[] = ['line' => $line, 'error' => 'Missing required name field.'];
                continue;
            }

            try {
                DB::transaction(function () use ($restaurantId, $mode, $row, $name, &$created, &$updated, &$skipped) {
                    $existing = null;
                    if (! empty($row['id'])) {
                        $existing = Customer::query()
                            ->where('restaurant_id', $restaurantId)
                            ->where('id', (int) $row['id'])
                            ->first();
                    }

                    if (! $existing && ! empty($row['email'])) {
                        $existing = Customer::query()
                            ->where('restaurant_id', $restaurantId)
                            ->whereRaw('LOWER(email) = ?', [strtolower(trim((string) $row['email']))])
                            ->first();
                    }

                    if (! $existing && ! empty($row['phone'])) {
                        $existing = Customer::query()
                            ->where('restaurant_id', $restaurantId)
                            ->where('phone', trim((string) $row['phone']))
                            ->first();
                    }

                    if ($existing && $mode === 'append') {
                        $skipped++;
                        return;
                    }

                    $payload = [
                        'restaurant_id' => $restaurantId,
                        'name' => $name,
                        'phone' => trim((string) ($row['phone'] ?? '')),
                        'email' => trim((string) ($row['email'] ?? '')),
                        'total_orders' => (int) ($row['total_orders'] ?? 0),
                        'total_spent' => (float) ($row['total_spent'] ?? 0),
                    ];

                    if ($existing) {
                        $existing->update($payload);
                        $updated++;
                    } else {
                        Customer::query()->create($payload);
                        $created++;
                    }
                }, 1);
            } catch (\Throwable $e) {
                $errors[] = ['line' => $line, 'error' => $e->getMessage()];
            }
        }

        return response()->json([
            'success' => true,
            'mode' => $mode,
            'summary' => [
                'total_rows' => count($rows),
                'created' => $created,
                'updated' => $updated,
                'skipped' => $skipped,
                'failed' => count($errors),
            ],
            'errors' => $errors,
        ]);
    }

    public function importSettings(Request $request): JsonResponse
    {
        $restaurantId = $this->ownerRestaurantId($request);
        if (! $restaurantId) {
            return $this->unauthorizedRestaurantContext();
        }

        [$rows, $mode] = $this->parseImportRows($request);
        if (is_string($rows)) {
            return response()->json([
                'success' => false,
                'message' => $rows,
            ], 422);
        }
        unset($mode);

        $flattened = $this->flattenSettingsPayload($rows);
        if (empty($flattened)) {
            return response()->json([
                'success' => false,
                'message' => 'No settings payload found in uploaded file.',
            ], 422);
        }

        $restaurant = Restaurant::query()->find($restaurantId);
        if (! $restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found.',
            ], 404);
        }

        $settings = Setting::query()->firstOrCreate(['restaurant_id' => $restaurantId], [
            'restaurant_name' => $restaurant->name,
        ]);

        $restaurantKeys = [
            'name',
            'email',
            'phone',
            'cover_image',
            'menu_template',
            'menu_primary_color',
            'menu_accent_color',
            'menu_style',
            'instagram',
            'facebook',
            'tiktok',
            'website',
            'google_maps_link',
            'store_lat',
            'store_lng',
        ];
        $settingKeys = [
            'restaurant_name',
            'logo',
            'address',
            'currency',
            'base_currency',
            'secondary_currency',
            'show_secondary_currency',
            'exchange_rate',
            'delivery_fee',
            'delivery_price_per_km',
            'minimum_delivery_fee',
            'max_delivery_distance_km',
            'delivery_zones',
            'min_order',
            'cash',
            'whish_money',
            'monty_pay',
            'accepts_orders',
            'enable_delivery',
            'enable_pickup',
            'enable_table_order',
            'is_open',
            'opening_time',
            'closing_time',
        ];

        $restaurantPayload = [];
        $settingsPayload = [];
        $unknown = [];
        foreach ($flattened as $key => $value) {
            if (in_array($key, $restaurantKeys, true)) {
                $restaurantPayload[$key] = $this->normalizeSettingValue($key, $value);
            } elseif (in_array($key, $settingKeys, true)) {
                $settingsPayload[$key] = $this->normalizeSettingValue($key, $value);
            } else {
                $unknown[] = $key;
            }
        }

        DB::transaction(function () use ($restaurant, $settings, $restaurantPayload, $settingsPayload) {
            if (! empty($restaurantPayload)) {
                $restaurant->update($restaurantPayload);
            }
            if (! empty($settingsPayload)) {
                $settings->update($settingsPayload);
            }
        }, 1);

        return response()->json([
            'success' => true,
            'summary' => [
                'updated_restaurant_fields' => array_keys($restaurantPayload),
                'updated_setting_fields' => array_keys($settingsPayload),
                'ignored_fields' => $unknown,
            ],
        ]);
    }

    public function report(Request $request)
    {
        $restaurantId = $this->ownerRestaurantId($request);
        if (! $restaurantId) {
            return $this->unauthorizedRestaurantContext();
        }

        $restaurant = Restaurant::query()
            ->with(['activeSubscription.plan', 'settings'])
            ->find($restaurantId);
        if (! $restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found.',
            ], 404);
        }

        $analyticsDenied = PlanEnforcement::ensureHasFeature(
            $restaurant,
            'analytics',
            'Upgrade your plan to use analytics.'
        );
        if ($analyticsDenied) {
            return $analyticsDenied;
        }

        $format = strtolower((string) $request->query('format', 'pdf'));
        if ($format === 'pdf') {
            $pdfDenied = PlanEnforcement::ensureHasFeature(
                $restaurant,
                'pdf_export',
                'Upgrade your plan to use PDF exports.'
            );
            if ($pdfDenied) {
                return $pdfDenied;
            }
        }

        $range = $this->normalizeRange($request->query('range'));
        [$start, $end, $previousStart, $previousEnd] = $this->resolveRangeWindow($range);

        $orders = Order::query()
            ->where('restaurant_id', $restaurantId)
            ->whereBetween('created_at', [$start, $end])
            ->get();
        $previousOrders = Order::query()
            ->where('restaurant_id', $restaurantId)
            ->whereBetween('created_at', [$previousStart, $previousEnd])
            ->get();

        $orderIds = $orders->pluck('id')->all();
        $currencyByOrder = $this->resolveOrderCurrencies($orderIds, $restaurantId);
        $metrics = $this->buildReportMetrics($orders, $currencyByOrder);
        $topItems = $this->topItems($restaurantId, $start, $end);
        $customersCount = Customer::query()->where('restaurant_id', $restaurantId)->count();

        $prevOrderIds = $previousOrders->pluck('id')->all();
        $prevCurrencyByOrder = $this->resolveOrderCurrencies($prevOrderIds, $restaurantId);
        $prevMetrics = $this->buildReportMetrics($previousOrders, $prevCurrencyByOrder);

        $growth = [
            'orders_delta' => (int) $metrics['total_orders'] - (int) $prevMetrics['total_orders'],
            'revenue_by_currency_delta' => $this->revenueDeltaByCurrency(
                $metrics['revenue_by_currency'],
                $prevMetrics['revenue_by_currency']
            ),
        ];

        $payload = [
            'scope' => 'business',
            'range' => $range,
            'start_date' => $start->toDateString(),
            'end_date' => $end->toDateString(),
            'business' => [
                'id' => $restaurantId,
                'name' => (string) ($restaurant?->name ?? 'Business'),
                'logo' => (string) ($restaurant?->cover_image ?? ''),
            ],
            'metrics' => [
                'total_orders' => $metrics['total_orders'],
                'revenue_by_currency' => $metrics['revenue_by_currency'],
                'average_order_value_by_currency' => $metrics['average_order_value_by_currency'],
                'orders_by_status' => $metrics['orders_by_status'],
                'customers_count' => $customersCount,
                'top_items' => $topItems,
                'growth' => $growth,
            ],
        ];

        if ($format === 'json') {
            return response()->json([
                'success' => true,
                'report' => $payload,
            ]);
        }

        $pdf = Pdf::loadView('reports.business', [
            'report' => $payload,
        ])->setPaper('a4');

        $requestedName = trim((string) $request->query('filename', ''));
        $safeRequestedName = preg_replace('/[^A-Za-z0-9._-]/', '', $requestedName);
        $downloadName = $safeRequestedName !== ''
            ? $safeRequestedName
            : sprintf('business-report-%s-%s.pdf', $range, now()->format('Ymd_His'));
        if (! str_ends_with(strtolower($downloadName), '.pdf')) {
            $downloadName .= '.pdf';
        }

        return $pdf->download($downloadName);
    }

    private function exportDownload(Request $request, string $entity, array $rows, bool $isSettings = false)
    {
        $format = strtolower((string) $request->query('format', 'json'));
        $format = in_array($format, ['json', 'csv'], true) ? $format : 'json';

        if ($format === 'json') {
            $filename = sprintf('%s-export-%s.json', $entity, now()->format('Ymd_His'));
            $json = $isSettings ? json_encode(($rows[0] ?? []), JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) : json_encode($rows, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);

            return response()->streamDownload(function () use ($json) {
                echo $json;
            }, $filename, [
                'Content-Type' => 'application/json',
            ]);
        }

        $filename = sprintf('%s-export-%s.csv', $entity, now()->format('Ymd_His'));
        $flatRows = $isSettings ? [$this->flattenForCsv($rows[0] ?? [])] : $rows;

        return response()->streamDownload(function () use ($flatRows) {
            $handle = fopen('php://output', 'w');
            $headers = $this->collectCsvHeaders($flatRows);
            fputcsv($handle, $headers);
            foreach ($flatRows as $row) {
                $line = [];
                foreach ($headers as $header) {
                    $value = $row[$header] ?? '';
                    if (is_array($value)) {
                        $value = json_encode($value, JSON_UNESCAPED_SLASHES);
                    }
                    $line[] = $value;
                }
                fputcsv($handle, $line);
            }
            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv',
        ]);
    }

    private function parseImportRows(Request $request): array
    {
        $request->validate([
            'file' => ['required', 'file', 'max:5120', 'mimes:csv,txt,json'],
            'mode' => ['nullable', 'in:replace,append'],
        ]);

        $mode = strtolower((string) ($request->query('mode') ?: $request->input('mode') ?: 'append'));
        if (! in_array($mode, ['replace', 'append'], true)) {
            $mode = 'append';
        }

        $file = $request->file('file');
        if (! $file) {
            return ['Missing file upload.', $mode];
        }

        $ext = strtolower((string) $file->getClientOriginalExtension());
        if ($ext === 'json') {
            $decoded = json_decode((string) file_get_contents($file->getRealPath()), true);
            if (! is_array($decoded)) {
                return ['Invalid JSON payload.', $mode];
            }
            $rows = array_is_list($decoded) ? $decoded : ($decoded['rows'] ?? $decoded);
            if (! is_array($rows)) {
                return ['Invalid JSON rows format.', $mode];
            }
        } else {
            $rows = $this->readCsvRows($file->getRealPath());
            if (is_string($rows)) {
                return [$rows, $mode];
            }
        }

        if (count($rows) > self::IMPORT_MAX_ROWS) {
            return [sprintf('Import file exceeds maximum allowed rows (%d).', self::IMPORT_MAX_ROWS), $mode];
        }

        return [$rows, $mode];
    }

    private function readCsvRows(string $path)
    {
        $handle = fopen($path, 'r');
        if (! $handle) {
            return 'Unable to read CSV file.';
        }

        $header = fgetcsv($handle);
        if (! is_array($header) || empty($header)) {
            fclose($handle);
            return 'CSV file is empty or missing headers.';
        }

        $headers = array_map(fn ($h) => trim((string) $h), $header);
        $rows = [];
        while (($line = fgetcsv($handle)) !== false) {
            if ($line === [null] || $line === false) {
                continue;
            }
            $row = [];
            foreach ($headers as $index => $key) {
                $row[$key] = $line[$index] ?? null;
            }
            $rows[] = $row;
        }
        fclose($handle);

        return $rows;
    }

    private function flattenForCsv(array $payload): array
    {
        $flat = [];
        foreach ($payload as $key => $value) {
            if (is_array($value)) {
                foreach ($value as $childKey => $childValue) {
                    $flat["{$key}.{$childKey}"] = is_array($childValue)
                        ? json_encode($childValue, JSON_UNESCAPED_SLASHES)
                        : $childValue;
                }
            } else {
                $flat[$key] = $value;
            }
        }

        return $flat;
    }

    private function collectCsvHeaders(array $rows): array
    {
        $headers = [];
        foreach ($rows as $row) {
            foreach ((array) $row as $key => $value) {
                unset($value);
                if (! in_array($key, $headers, true)) {
                    $headers[] = $key;
                }
            }
        }
        return $headers;
    }

    private function flattenSettingsPayload(array $rows): array
    {
        if (isset($rows['business']) || isset($rows['settings'])) {
            return $this->flattenForSettingsImport($rows);
        }

        if (isset($rows[0]) && is_array($rows[0]) && (isset($rows[0]['business']) || isset($rows[0]['settings']))) {
            return $this->flattenForSettingsImport($rows[0]);
        }

        if (array_is_list($rows)) {
            $flat = [];
            foreach ($rows as $row) {
                if (! is_array($row)) {
                    continue;
                }
                if (isset($row['key']) && array_key_exists('value', $row)) {
                    $flat[trim((string) $row['key'])] = $row['value'];
                    continue;
                }
                foreach ($row as $key => $value) {
                    $flat[trim((string) $key)] = $value;
                }
            }

            return $flat;
        }

        return [];
    }

    private function flattenForSettingsImport(array $payload): array
    {
        $flat = [];
        foreach (['business', 'settings'] as $scope) {
            if (! is_array($payload[$scope] ?? null)) {
                continue;
            }
            foreach ($payload[$scope] as $key => $value) {
                $flat[$key] = $value;
            }
        }

        return $flat;
    }

    private function normalizeSettingValue(string $key, mixed $value): mixed
    {
        $boolFields = [
            'show_secondary_currency',
            'cash',
            'whish_money',
            'monty_pay',
            'accepts_orders',
            'enable_delivery',
            'enable_pickup',
            'enable_table_order',
            'is_open',
        ];
        $floatFields = [
            'store_lat',
            'store_lng',
            'exchange_rate',
            'delivery_fee',
            'delivery_price_per_km',
            'minimum_delivery_fee',
            'max_delivery_distance_km',
            'min_order',
        ];

        if (in_array($key, $boolFields, true)) {
            return $this->toBool($value);
        }
        if (in_array($key, $floatFields, true)) {
            if ($value === null || $value === '') {
                return null;
            }
            return (float) $value;
        }
        if ($key === 'delivery_zones') {
            if (is_string($value)) {
                $decoded = json_decode($value, true);
                return is_array($decoded) ? $decoded : [];
            }
            return is_array($value) ? $value : [];
        }

        return is_string($value) ? trim($value) : $value;
    }

    private function normalizeRange(?string $range): string
    {
        $value = strtolower(trim((string) $range));
        if (in_array($value, ['daily', 'monthly', 'quarterly'], true)) {
            return $value;
        }

        return 'daily';
    }

    private function resolveRangeWindow(string $range): array
    {
        $now = Carbon::now();
        if ($range === 'monthly') {
            $start = $now->copy()->startOfMonth();
            $end = $now->copy()->endOfDay();
            $previousStart = $start->copy()->subMonth()->startOfMonth();
            $previousEnd = $start->copy()->subMonth()->endOfMonth()->endOfDay();
            return [$start, $end, $previousStart, $previousEnd];
        }

        if ($range === 'quarterly') {
            $start = $now->copy()->startOfQuarter();
            $end = $now->copy()->endOfDay();
            $previousStart = $start->copy()->subQuarter()->startOfQuarter();
            $previousEnd = $start->copy()->subQuarter()->endOfQuarter()->endOfDay();
            return [$start, $end, $previousStart, $previousEnd];
        }

        $start = $now->copy()->startOfDay();
        $end = $now->copy()->endOfDay();
        $previousStart = $start->copy()->subDay()->startOfDay();
        $previousEnd = $start->copy()->subDay()->endOfDay();
        return [$start, $end, $previousStart, $previousEnd];
    }

    private function resolveOrderCurrencies(array $orderIds, int $restaurantId): array
    {
        $fallback = $this->resolveRestaurantCurrencyCode($restaurantId);
        if (empty($orderIds)) {
            return [];
        }

        $txs = PaymentTransaction::query()
            ->whereIn('order_id', $orderIds)
            ->orderBy('order_id')
            ->orderByDesc('id')
            ->get(['order_id', 'currency']);

        $map = [];
        foreach ($txs as $tx) {
            $orderId = (int) $tx->order_id;
            if (isset($map[$orderId])) {
                continue;
            }
            $currency = $this->normalizeCurrencyCode($tx->currency, '');
            if ($currency !== '') {
                $map[$orderId] = $currency;
            }
        }

        foreach ($orderIds as $orderId) {
            $orderKey = (int) $orderId;
            if (! isset($map[$orderKey])) {
                $map[$orderKey] = $fallback;
            }
        }

        return $map;
    }

    private function buildReportMetrics($orders, array $currencyByOrder): array
    {
        $totalsByCurrency = [];
        $countsByCurrency = [];
        $ordersByStatus = [];
        $totalOrders = 0;

        foreach ($orders as $order) {
            $totalOrders++;
            $status = strtolower((string) ($order->status ?? 'unknown'));
            $ordersByStatus[$status] = (int) ($ordersByStatus[$status] ?? 0) + 1;

            $orderId = (int) $order->id;
            $currency = $currencyByOrder[$orderId] ?? $this->fallbackCurrencyCode();
            $total = (float) ($order->total ?? 0);

            $totalsByCurrency[$currency] = (float) ($totalsByCurrency[$currency] ?? 0) + $total;
            $countsByCurrency[$currency] = (int) ($countsByCurrency[$currency] ?? 0) + 1;
        }

        ksort($totalsByCurrency);
        ksort($countsByCurrency);
        ksort($ordersByStatus);

        $revenueByCurrency = [];
        foreach ($totalsByCurrency as $currency => $value) {
            $revenueByCurrency[] = [
                'currency' => $currency,
                'total' => round((float) $value, 2),
            ];
        }

        $aovByCurrency = [];
        foreach ($totalsByCurrency as $currency => $value) {
            $count = (int) ($countsByCurrency[$currency] ?? 0);
            $aovByCurrency[] = [
                'currency' => $currency,
                'average' => $count > 0 ? round(((float) $value) / $count, 2) : 0,
                'orders' => $count,
            ];
        }

        return [
            'total_orders' => $totalOrders,
            'revenue_by_currency' => $revenueByCurrency,
            'average_order_value_by_currency' => $aovByCurrency,
            'orders_by_status' => $ordersByStatus,
        ];
    }

    private function topItems(int $restaurantId, Carbon $start, Carbon $end): array
    {
        if (! Schema::hasTable('order_items') || ! Schema::hasTable('orders')) {
            return [];
        }

        return DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.restaurant_id', $restaurantId)
            ->whereBetween('orders.created_at', [$start, $end])
            ->groupBy('order_items.item_name')
            ->selectRaw('order_items.item_name as name, SUM(order_items.quantity) as quantity, SUM(COALESCE(order_items.total_price, order_items.price * order_items.quantity, order_items.unit_price * order_items.quantity, 0)) as revenue')
            ->orderByDesc('quantity')
            ->limit(10)
            ->get()
            ->map(fn ($row) => [
                'name' => (string) ($row->name ?? ''),
                'quantity' => (int) ($row->quantity ?? 0),
                'revenue' => round((float) ($row->revenue ?? 0), 2),
            ])
            ->values()
            ->all();
    }

    private function revenueDeltaByCurrency(array $current, array $previous): array
    {
        $mapCurrent = [];
        foreach ($current as $row) {
            $mapCurrent[(string) ($row['currency'] ?? '')] = (float) ($row['total'] ?? 0);
        }
        $mapPrevious = [];
        foreach ($previous as $row) {
            $mapPrevious[(string) ($row['currency'] ?? '')] = (float) ($row['total'] ?? 0);
        }

        $currencies = array_values(array_unique(array_merge(array_keys($mapCurrent), array_keys($mapPrevious))));
        sort($currencies);

        $out = [];
        foreach ($currencies as $currency) {
            $out[] = [
                'currency' => $currency,
                'delta' => round(($mapCurrent[$currency] ?? 0) - ($mapPrevious[$currency] ?? 0), 2),
            ];
        }

        return $out;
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

    private function unauthorizedRestaurantContext(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => 'No business context found for this owner.',
        ], 422);
    }

    private function toBool(mixed $value): bool
    {
        if (is_bool($value)) {
            return $value;
        }
        if (is_numeric($value)) {
            return (int) $value !== 0;
        }
        $text = strtolower(trim((string) $value));
        return in_array($text, ['1', 'true', 'yes', 'on'], true);
    }

    private function nullableFloat(mixed $value): ?float
    {
        if ($value === null || $value === '') {
            return null;
        }
        return (float) $value;
    }
}
