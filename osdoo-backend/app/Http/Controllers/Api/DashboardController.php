<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Order;
use Carbon\Carbon;

class DashboardController extends Controller
{
    public function summary(Request $request)
    {
        $user = $request->user();

        if (!$user || !$user->restaurant_id) {
            return response()->json([
                'message' => 'Unauthorized'
            ], 401);
        }

        $restaurantId = $user->restaurant_id;
        $today = Carbon::today();

        try {

            $todayOrdersCount = Order::where('restaurant_id', $restaurantId)
                ->whereDate('placed_at', $today)
                ->count() ?? 0;

            $todayRevenue = Order::where('restaurant_id', $restaurantId)
                ->whereDate('placed_at', $today)
                ->sum('total') ?? 0;

            $activeOrdersCount = Order::where('restaurant_id', $restaurantId)
                ->whereIn('status', ['pending', 'confirmed', 'preparing', 'ready'])
                ->count() ?? 0;

            $totalOrdersCount = Order::where('restaurant_id', $restaurantId)
                ->count() ?? 0;

            $recentOrders = Order::where('restaurant_id', $restaurantId)
                ->orderByDesc('created_at')
                ->take(5)
                ->get() ?? [];

            return response()->json([
                'today_orders_count' => (int) $todayOrdersCount,
                'today_revenue' => (float) $todayRevenue,
                'active_orders_count' => (int) $activeOrdersCount,
                'total_orders_count' => (int) $totalOrdersCount,
                'recent_orders' => $recentOrders,
            ]);

        } catch (\Throwable $e) {

            return response()->json([
                'today_orders_count' => 0,
                'today_revenue' => 0,
                'active_orders_count' => 0,
                'total_orders_count' => 0,
                'recent_orders' => [],
                'error' => $e->getMessage()
            ], 200);
        }
    }
}