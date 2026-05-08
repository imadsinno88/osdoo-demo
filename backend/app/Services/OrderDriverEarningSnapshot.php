<?php

namespace App\Services;

use App\Models\Order;
use App\Models\Setting;
use Illuminate\Support\Facades\Schema;

/**
 * One-time per order snapshot of driver earnings.
 * When driver_earning_mode_used is already set, never recalculates (immutable).
 * If still missing when the order reaches delivered or completed, the next ensure() will fill it.
 */
class OrderDriverEarningSnapshot
{
    public function ensure(Order $order): void
    {
        if ($order->delivery_type !== 'delivery') {
            return;
        }
        if (! $order->assigned_driver_user_id) {
            return;
        }
        if (! Schema::hasColumn('orders', 'driver_earning_amount')
            || ! Schema::hasColumn('orders', 'driver_earning_mode_used')) {
            return;
        }
        if ($order->driver_earning_mode_used !== null) {
            return;
        }

        $s = (string) $order->status;
        if (! in_array($s, ['delivered', 'completed'], true)) {
            return;
        }

        $settings = Setting::query()
            ->where('restaurant_id', $order->restaurant_id)
            ->first();

        $mode = $this->resolveMode($settings);
        $amount = $this->computeAmount($order, $settings, $mode);

        $order->driver_earning_amount = round($amount, 2);
        $order->driver_earning_mode_used = $mode;
        $order->saveQuietly();
    }

    private function resolveMode(?Setting $settings): string
    {
        if (! $settings || ! Schema::hasColumn('settings', 'driver_earning_mode')) {
            return 'fixed';
        }

        $m = strtolower(trim((string) ($settings->driver_earning_mode ?? 'fixed')));

        return $m === 'percentage' ? 'percentage' : 'fixed';
    }

    private function computeAmount(Order $order, ?Setting $settings, string $mode): float
    {
        if ($mode === 'percentage') {
            $pct = 0.0;
            if ($settings && Schema::hasColumn('settings', 'driver_earning_percentage')) {
                $pct = (float) ($settings->driver_earning_percentage ?? 0);
            }
            $fee = (float) ($order->delivery_fee ?? 0);

            return $fee * ($pct / 100.0);
        }

        $fixed = 0.0;
        if ($settings && Schema::hasColumn('settings', 'driver_fixed_earning')) {
            $fixed = (float) ($settings->driver_fixed_earning ?? 0);
        }

        return $fixed;
    }
}
