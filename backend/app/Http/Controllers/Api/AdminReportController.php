<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Models\Restaurant;
use App\Support\ResolvesCurrency;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class AdminReportController extends Controller
{
    use ResolvesCurrency;

    public function report(Request $request)
    {
        $range = $this->normalizeRange($request->query('range'));
        [$start, $end, $previousStart, $previousEnd] = $this->resolveRangeWindow($range);

        $orders = Order::query()
            ->whereBetween('created_at', [$start, $end])
            ->get();
        $previousOrders = Order::query()
            ->whereBetween('created_at', [$previousStart, $previousEnd])
            ->get();

        $orderIds = $orders->pluck('id')->all();
        $currencyByOrder = $this->resolveOrderCurrenciesForAdmin($orders, $orderIds);
        $metrics = $this->buildMetrics($orders, $currencyByOrder);

        $prevOrderIds = $previousOrders->pluck('id')->all();
        $prevCurrencyByOrder = $this->resolveOrderCurrenciesForAdmin($previousOrders, $prevOrderIds);
        $prevMetrics = $this->buildMetrics($previousOrders, $prevCurrencyByOrder);

        $payload = [
            'scope' => 'admin',
            'range' => $range,
            'start_date' => $start->toDateString(),
            'end_date' => $end->toDateString(),
            'platform' => [
                'businesses_count' => Restaurant::query()->count(),
            ],
            'metrics' => [
                'total_orders' => $metrics['total_orders'],
                'revenue_by_currency' => $metrics['revenue_by_currency'],
                'vat_collected_by_currency' => $metrics['vat_collected_by_currency'],
                'net_revenue_before_vat_by_currency' => $metrics['net_revenue_before_vat_by_currency'],
                'average_order_value_by_currency' => $metrics['average_order_value_by_currency'],
                'orders_by_status' => $metrics['orders_by_status'],
                'customers_count' => Customer::query()->count(),
                'top_items' => $this->topItems($start, $end),
                'growth' => [
                    'orders_delta' => (int) $metrics['total_orders'] - (int) $prevMetrics['total_orders'],
                    'revenue_by_currency_delta' => $this->deltaByCurrency(
                        $metrics['revenue_by_currency'],
                        $prevMetrics['revenue_by_currency']
                    ),
                ],
            ],
        ];

        if (strtolower((string) $request->query('format', 'pdf')) === 'json') {
            return response()->json([
                'success' => true,
                'report' => $payload,
            ]);
        }

        $pdf = Pdf::loadView('reports.admin', [
            'report' => $payload,
        ])->setPaper('a4');

        return $pdf->download(sprintf('admin-report-%s-%s.pdf', $range, now()->format('Ymd_His')));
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

    private function resolveOrderCurrenciesForAdmin($orders, array $orderIds): array
    {
        $restaurantIds = $orders->pluck('restaurant_id')->filter()->unique()->values()->all();
        $restaurantFallback = [];
        foreach ($restaurantIds as $restaurantId) {
            $restaurantFallback[(int) $restaurantId] = $this->resolveRestaurantCurrencyCode((int) $restaurantId);
        }

        $txs = empty($orderIds)
            ? collect()
            : PaymentTransaction::query()
                ->whereIn('order_id', $orderIds)
                ->orderBy('order_id')
                ->orderByDesc('id')
                ->get(['order_id', 'currency']);

        $txMap = [];
        foreach ($txs as $tx) {
            $orderId = (int) $tx->order_id;
            if (isset($txMap[$orderId])) {
                continue;
            }
            $currency = $this->normalizeCurrencyCode($tx->currency, '');
            if ($currency !== '') {
                $txMap[$orderId] = $currency;
            }
        }

        $result = [];
        foreach ($orders as $order) {
            $orderId = (int) $order->id;
            if (isset($txMap[$orderId])) {
                $result[$orderId] = $txMap[$orderId];
                continue;
            }

            $restaurantId = (int) ($order->restaurant_id ?? 0);
            $result[$orderId] = $restaurantFallback[$restaurantId] ?? $this->fallbackCurrencyCode();
        }

        return $result;
    }

    private function buildMetrics($orders, array $currencyByOrder): array
    {
        $totalOrders = 0;
        $ordersByStatus = [];
        $totalsByCurrency = [];
        $vatByCurrency = [];
        $netBeforeVatByCurrency = [];
        $countsByCurrency = [];

        foreach ($orders as $order) {
            $totalOrders++;
            $status = strtolower((string) ($order->status ?? 'unknown'));
            $ordersByStatus[$status] = (int) ($ordersByStatus[$status] ?? 0) + 1;

            $currency = $currencyByOrder[(int) $order->id] ?? $this->fallbackCurrencyCode();
            $total = (float) ($order->total ?? 0);
            $vatAmount = (float) ($order->vat_amount ?? 0);
            $netBeforeVat = $order->total_before_vat !== null
                ? (float) $order->total_before_vat
                : max(0.0, $total - $vatAmount);
            $totalsByCurrency[$currency] = (float) ($totalsByCurrency[$currency] ?? 0) + $total;
            $vatByCurrency[$currency] = (float) ($vatByCurrency[$currency] ?? 0) + $vatAmount;
            $netBeforeVatByCurrency[$currency] = (float) ($netBeforeVatByCurrency[$currency] ?? 0) + $netBeforeVat;
            $countsByCurrency[$currency] = (int) ($countsByCurrency[$currency] ?? 0) + 1;
        }

        ksort($ordersByStatus);
        ksort($totalsByCurrency);
        ksort($vatByCurrency);
        ksort($netBeforeVatByCurrency);

        $revenueByCurrency = [];
        $vatCollectedByCurrency = [];
        $netRevenueBeforeVatByCurrency = [];
        $averageByCurrency = [];
        foreach ($totalsByCurrency as $currency => $value) {
            $count = (int) ($countsByCurrency[$currency] ?? 0);
            $revenueByCurrency[] = [
                'currency' => $currency,
                'total' => round((float) $value, 2),
            ];
            $vatCollectedByCurrency[] = [
                'currency' => $currency,
                'total' => round((float) ($vatByCurrency[$currency] ?? 0), 2),
            ];
            $netRevenueBeforeVatByCurrency[] = [
                'currency' => $currency,
                'total' => round((float) ($netBeforeVatByCurrency[$currency] ?? 0), 2),
            ];
            $averageByCurrency[] = [
                'currency' => $currency,
                'average' => $count > 0 ? round(((float) $value) / $count, 2) : 0,
                'orders' => $count,
            ];
        }

        return [
            'total_orders' => $totalOrders,
            'orders_by_status' => $ordersByStatus,
            'revenue_by_currency' => $revenueByCurrency,
            'vat_collected_by_currency' => $vatCollectedByCurrency,
            'net_revenue_before_vat_by_currency' => $netRevenueBeforeVatByCurrency,
            'average_order_value_by_currency' => $averageByCurrency,
        ];
    }

    private function topItems(Carbon $start, Carbon $end): array
    {
        if (! Schema::hasTable('order_items') || ! Schema::hasTable('orders')) {
            return [];
        }

        return DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->whereBetween('orders.created_at', [$start, $end])
            ->groupBy('order_items.item_name')
            ->selectRaw('order_items.item_name as name, SUM(order_items.quantity) as quantity, SUM(COALESCE(order_items.total_price, order_items.price * order_items.quantity, order_items.unit_price * order_items.quantity, 0)) as revenue')
            ->orderByDesc('quantity')
            ->limit(15)
            ->get()
            ->map(fn ($row) => [
                'name' => (string) ($row->name ?? ''),
                'quantity' => (int) ($row->quantity ?? 0),
                'revenue' => round((float) ($row->revenue ?? 0), 2),
            ])
            ->values()
            ->all();
    }

    private function deltaByCurrency(array $current, array $previous): array
    {
        $currentMap = [];
        foreach ($current as $row) {
            $currentMap[(string) ($row['currency'] ?? '')] = (float) ($row['total'] ?? 0);
        }

        $previousMap = [];
        foreach ($previous as $row) {
            $previousMap[(string) ($row['currency'] ?? '')] = (float) ($row['total'] ?? 0);
        }

        $currencies = array_values(array_unique(array_merge(array_keys($currentMap), array_keys($previousMap))));
        sort($currencies);

        $result = [];
        foreach ($currencies as $currency) {
            $result[] = [
                'currency' => $currency,
                'delta' => round(($currentMap[$currency] ?? 0) - ($previousMap[$currency] ?? 0), 2),
            ];
        }

        return $result;
    }
}
