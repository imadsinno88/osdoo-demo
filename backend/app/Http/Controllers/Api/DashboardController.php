<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Restaurant;
use App\Support\ResolvesCurrency;
use App\Support\ResolvesRestaurantContext;
use App\Services\PlanEnforcement;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Carbon\Carbon;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

class DashboardController extends Controller
{
    use ResolvesCurrency, ResolvesRestaurantContext;

    public function summary(Request $request)
    {
        $user = $request->user();

        $restaurantId = $this->resolveRestaurantIdForUser($user);

        if (! $user || ! $restaurantId) {
            return response()->json([
                'message' => 'Unauthorized'
            ], 401);
        }

        $restaurant = Restaurant::query()
            ->with(['activeSubscription.plan', 'settings'])
            ->find($restaurantId);

        if (! $restaurant) {
            return response()->json([
                'message' => 'Restaurant not found.',
            ], 404);
        }

        $denied = PlanEnforcement::ensureHasFeature(
            $restaurant,
            'analytics',
            'Upgrade your plan to use analytics.'
        );
        if ($denied) {
            return $denied;
        }

        if (! Schema::hasTable('orders')) {
            return response()->json($this->zeroSummaryPayload($restaurant));
        }

        $totalColumn = Schema::hasColumn('orders', 'total');
        $statusColumn = Schema::hasColumn('orders', 'status');
        $dateColumn = Schema::hasColumn('orders', 'placed_at')
            ? 'placed_at'
            : (Schema::hasColumn('orders', 'created_at') ? 'created_at' : null);

        $base = Order::query()->where('restaurant_id', $restaurantId);
        $today = Carbon::today();

        $todayOrdersCount = 0;
        $todayRevenue = 0.0;
        if ($dateColumn !== null) {
            $todayOrdersCount = (int) (clone $base)
                ->whereDate($dateColumn, $today)
                ->count();
            if ($totalColumn) {
                $todayRevenue = (float) (clone $base)
                    ->whereDate($dateColumn, $today)
                    ->sum('total');
            }
        }

        $pendingOrdersCount = 0;
        $activeOrdersCount = 0;
        $completedOrdersCount = 0;
        $cancelledOrdersCount = 0;

        if ($statusColumn) {
            $pendingOrdersCount = (int) (clone $base)->where('status', 'pending')->count();
            $activeOrdersCount = (int) (clone $base)
                ->whereIn('status', ['confirmed', 'preparing', 'ready', 'out_for_delivery'])
                ->count();
            $completedOrdersCount = (int) (clone $base)
                ->whereIn('status', ['completed', 'delivered'])
                ->count();
            $cancelledOrdersCount = (int) (clone $base)
                ->whereIn('status', ['cancelled', 'canceled'])
                ->count();
        }

        $totalRevenue = 0.0;
        $totalVatCollected = 0.0;
        $netRevenueBeforeVat = 0.0;
        if ($totalColumn) {
            if ($statusColumn) {
                $totalRevenue = (float) (clone $base)
                    ->whereIn('status', ['completed', 'delivered'])
                    ->sum('total');
                if (Schema::hasColumn('orders', 'vat_amount')) {
                    $totalVatCollected = (float) (clone $base)
                        ->whereIn('status', ['completed', 'delivered'])
                        ->sum('vat_amount');
                }
                if (Schema::hasColumn('orders', 'total_before_vat')) {
                    $netRevenueBeforeVat = (float) (clone $base)
                        ->whereIn('status', ['completed', 'delivered'])
                        ->sum('total_before_vat');
                } else {
                    $netRevenueBeforeVat = max(0, $totalRevenue - $totalVatCollected);
                }
            } else {
                $totalRevenue = (float) (clone $base)->sum('total');
                if (Schema::hasColumn('orders', 'vat_amount')) {
                    $totalVatCollected = (float) (clone $base)->sum('vat_amount');
                }
                if (Schema::hasColumn('orders', 'total_before_vat')) {
                    $netRevenueBeforeVat = (float) (clone $base)->sum('total_before_vat');
                } else {
                    $netRevenueBeforeVat = max(0, $totalRevenue - $totalVatCollected);
                }
            }
        }

        $totalOrdersCount = (int) (clone $base)->count();

        $recentOrdersQuery = Order::query()->where('restaurant_id', $restaurantId);
        if (Schema::hasColumn('orders', 'created_at')) {
            $recentOrdersQuery->orderByDesc('created_at');
        } elseif (Schema::hasColumn('orders', 'id')) {
            $recentOrdersQuery->orderByDesc('id');
        }
        $recentOrders = $recentOrdersQuery->take(5)->get();

        return response()->json([
            'currency' => $this->resolveSettingsCurrency($restaurant->settings),
            'today_orders_count' => $todayOrdersCount,
            'today_revenue' => round($todayRevenue, 2),
            'active_orders_count' => $activeOrdersCount,
            'total_orders_count' => $totalOrdersCount,
            'pending_orders_count' => $pendingOrdersCount,
            'completed_orders_count' => $completedOrdersCount,
            'cancelled_orders_count' => $cancelledOrdersCount,
            'total_revenue' => round($totalRevenue, 2),
            'total_vat_collected' => round($totalVatCollected, 2),
            'net_revenue_before_vat' => round($netRevenueBeforeVat, 2),
            'recent_orders' => $recentOrders,
        ]);
    }

    public function export(Request $request)
    {
        $user = $request->user();
        $restaurantId = $this->resolveRestaurantIdForUser($user);

        if (! $user || ! $restaurantId) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $restaurant = Restaurant::query()
            ->with(['activeSubscription.plan', 'settings'])
            ->find($restaurantId);

        if (! $restaurant) {
            return response()->json(['message' => 'Restaurant not found.'], 404);
        }

        $analyticsDenied = PlanEnforcement::ensureHasFeature(
            $restaurant,
            'analytics',
            'Upgrade your plan to use analytics.'
        );
        if ($analyticsDenied) {
            return $analyticsDenied;
        }

        $pdfDenied = PlanEnforcement::ensureHasFeature(
            $restaurant,
            'pdf_export',
            'Upgrade your plan to use PDF exports.'
        );
        if ($pdfDenied) {
            return $pdfDenied;
        }

        try {
            [$start, $end] = $this->resolveExportRangeWindow($this->normalizeExportRange($request->query('range')));

            $orders = Order::query()
                ->where('restaurant_id', (int) $restaurant->id)
                ->whereBetween('created_at', [$start, $end])
                ->orderByDesc('created_at')
                ->get();

            if ($orders->isEmpty()) {
                return response()->json([
                    'success' => false,
                    'message' => 'No data available',
                ], 200);
            }

            $vatCollected = Schema::hasColumn('orders', 'vat_amount')
                ? (float) $orders->sum('vat_amount')
                : 0.0;
            $grossRevenue = (float) $orders->sum('total');
            $netRevenueBeforeVat = Schema::hasColumn('orders', 'total_before_vat')
                ? (float) $orders->sum('total_before_vat')
                : max(0.0, $grossRevenue - $vatCollected);

            $pdf = Pdf::loadView('pdf.analytics', [
                'orders' => $orders,
                'restaurant' => $restaurant,
                'currency' => $this->resolveSettingsCurrency($restaurant->settings),
                'start_date' => $start->toDateString(),
                'end_date' => $end->toDateString(),
                'total_vat_collected' => round($vatCollected, 2),
                'gross_revenue' => round($grossRevenue, 2),
                'net_revenue_before_vat' => round($netRevenueBeforeVat, 2),
            ])->setPaper('a4');

            $filename = 'analytics-'.now()->format('Y-m-d').'.pdf';

            return response()->streamDownload(function () use ($pdf) {
                echo $pdf->output();
            }, $filename, [
                'Content-Type' => 'application/pdf',
            ]);
        } catch (\Exception $e) {
            Log::error('PDF ERROR: '.$e->getMessage(), [
                'restaurant_id' => (int) $restaurant->id,
                'user_id' => (int) $user->id,
            ]);

            return response()->json([
                'error' => 'PDF failed',
            ], 500);
        }
    }

    private function zeroSummaryPayload(Restaurant $restaurant): array
    {
        return [
            'currency' => $this->resolveSettingsCurrency($restaurant->settings),
            'today_orders_count' => 0,
            'today_revenue' => 0.0,
            'active_orders_count' => 0,
            'total_orders_count' => 0,
            'pending_orders_count' => 0,
            'completed_orders_count' => 0,
            'cancelled_orders_count' => 0,
            'total_revenue' => 0.0,
            'total_vat_collected' => 0.0,
            'net_revenue_before_vat' => 0.0,
            'recent_orders' => [],
        ];
    }

    private function normalizeExportRange(?string $range): string
    {
        $value = strtolower(trim((string) $range));
        if (in_array($value, ['daily', 'monthly', 'quarterly'], true)) {
            return $value;
        }

        return 'daily';
    }

    private function resolveExportRangeWindow(string $range): array
    {
        $now = Carbon::now();

        if ($range === 'monthly') {
            return [$now->copy()->startOfMonth(), $now->copy()->endOfDay()];
        }

        if ($range === 'quarterly') {
            return [$now->copy()->startOfQuarter(), $now->copy()->endOfDay()];
        }

        return [$now->copy()->startOfDay(), $now->copy()->endOfDay()];
    }
}
