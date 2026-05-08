<?php

namespace App\Services;

use App\Events\OrderUpdated;
use App\Events\PublicOrderTrackingUpdated;
use App\Models\Order;
use App\Models\Restaurant;
use App\Models\Setting;
use App\Models\User;
use App\Support\HaversineKm;
use Illuminate\Support\Facades\Schema;

class DriverAssignmentService
{
    /** Realtime accept window; override via static config if you add a settings column later. */
    public const DEFAULT_ASSIGNMENT_TIMEOUT_SECONDS = 60;

    public function markPendingForAssignedDriver(Order $order, ?Setting $settings = null): void
    {
        if (! $this->ordersHasAssignmentStateColumns()) {
            return;
        }
        if (! $order->assigned_driver_user_id) {
            return;
        }

        $order->driver_assignment_status = 'pending';
        $order->driver_assignment_expires_at = now()->addSeconds($this->resolveTimeoutSeconds($settings));
        if (Schema::hasColumn('orders', 'reassign_excluded_driver_user_id')) {
            $order->reassign_excluded_driver_user_id = null;
        }
    }

    public function markManualContactWithoutLinkedDriver(Order $order): void
    {
        if (! $this->ordersHasAssignmentStateColumns()) {
            return;
        }
        if ($order->assigned_driver_user_id) {
            return;
        }
        $order->driver_assignment_status = 'accepted';
        $order->driver_assignment_expires_at = null;
        if (Schema::hasColumn('orders', 'reassign_excluded_driver_user_id')) {
            $order->reassign_excluded_driver_user_id = null;
        }
    }

    public function clearAssignmentStateOnUnassign(Order $order): void
    {
        if (! $this->ordersHasAssignmentStateColumns()) {
            return;
        }
        if ($order->assigned_driver_user_id) {
            return;
        }
        $order->driver_assignment_status = null;
        $order->driver_assignment_expires_at = null;
        if (Schema::hasColumn('orders', 'reassign_excluded_driver_user_id')) {
            $order->reassign_excluded_driver_user_id = null;
        }
    }

    /**
     * Opportunistic: pending + expired → timeout, unassign, one-shot re-dispatch.
     */
    public function processDueAssignmentTimeoutsForRestaurant(?int $restaurantId): void
    {
        if (! $restaurantId || ! $this->ordersHasAssignmentStateColumns()) {
            return;
        }

        $ids = Order::query()
            ->where('restaurant_id', $restaurantId)
            ->where('delivery_type', 'delivery')
            ->where('driver_assignment_status', 'pending')
            ->whereNotNull('assigned_driver_user_id')
            ->whereNotNull('driver_assignment_expires_at')
            ->where('driver_assignment_expires_at', '<', now())
            ->pluck('id')
            ->all();

        foreach ($ids as $id) {
            $o = Order::query()->find($id);
            if (! $o) {
                continue;
            }
            $this->applyTimeoutUnassign($o);
        }
    }

    public function tryAutoAssign(Order $order): void
    {
        if (! Schema::hasTable('orders')) {
            return;
        }

        $this->processDueAssignmentTimeoutsForRestaurant(
            $order->restaurant_id ? (int) $order->restaurant_id : null
        );

        if ($order->delivery_type !== 'delivery') {
            return;
        }
        if ($order->assigned_driver_user_id) {
            return;
        }

        $settings = Setting::query()
            ->where('restaurant_id', $order->restaurant_id)
            ->first();

        if (! $this->shouldAutoAssign($settings)) {
            return;
        }

        $driver = $this->pickAvailableDriver($order);
        if (! $driver) {
            return;
        }

        $order->assigned_driver_user_id = $driver->id;
        $order->assigned_driver_name = $this->displayName($driver);
        $order->assigned_driver_phone = $this->displayPhone($driver);
        $this->markPendingForAssignedDriver($order, $settings);
        $order->save();

        app(OrderDriverEarningSnapshot::class)->ensure($order->fresh());
    }

    public function shouldAutoAssign(?Setting $settings): bool
    {
        if (! $settings || ! Schema::hasColumn('settings', 'auto_assign_delivery_orders')) {
            return false;
        }

        return (bool) $settings->auto_assign_delivery_orders
            && ! (bool) $settings->manual_assign_delivery_orders;
    }

    public function applyRejectOrSkip(Order $order, int $actorDriverUserId, string $endingStatus): bool
    {
        if (! in_array($endingStatus, ['rejected', 'skipped'], true)) {
            return false;
        }
        if ((int) $order->assigned_driver_user_id !== $actorDriverUserId) {
            return false;
        }
        if (! $this->ordersHasAssignmentStateColumns()) {
            return false;
        }
        if (strtolower((string) $order->driver_assignment_status) !== 'pending') {
            return false;
        }

        $prev = (int) $order->assigned_driver_user_id;
        $order->driver_assignment_status = $endingStatus;
        $this->unassignDriverFields($order, $prev);
        $order->save();

        $this->reequeueAutoAssign($order);

        return true;
    }

    public function acceptPendingAssignment(Order $order, int $driverUserId): bool
    {
        if (! $this->ordersHasAssignmentStateColumns()) {
            return false;
        }
        if ((int) $order->assigned_driver_user_id !== $driverUserId) {
            return false;
        }
        if (strtolower((string) $order->driver_assignment_status) !== 'pending') {
            return false;
        }

        $order->driver_assignment_status = 'accepted';
        $order->driver_assignment_expires_at = null;
        if (Schema::hasColumn('orders', 'reassign_excluded_driver_user_id')) {
            $order->reassign_excluded_driver_user_id = null;
        }
        $order->save();

        return true;
    }

    /**
     * Manual mode: exactly one of the flags should be true; default manual true.
     */
    public function normalizeAssignmentFlags(bool $auto, bool $manual): array
    {
        if ($auto) {
            return ['auto_assign_delivery_orders' => true, 'manual_assign_delivery_orders' => false];
        }

        return ['auto_assign_delivery_orders' => false, 'manual_assign_delivery_orders' => true];
    }

    private function reequeueAutoAssign(Order $order): void
    {
        $o = $order->fresh();
        if (! $o) {
            return;
        }
        $this->tryAutoAssign($o);
        $fresh = $o->fresh();
        if ($fresh) {
            event(new OrderUpdated($fresh));
            event(new PublicOrderTrackingUpdated($fresh));
        }
    }

    private function applyTimeoutUnassign(Order $order): void
    {
        if (strtolower((string) $order->driver_assignment_status) !== 'pending') {
            return;
        }
        if ($order->driver_assignment_expires_at && $order->driver_assignment_expires_at->isFuture()) {
            return;
        }

        $prev = (int) $order->assigned_driver_user_id;
        if ($prev < 1) {
            return;
        }

        $order->driver_assignment_status = 'timeout';
        $this->unassignDriverFields($order, $prev);
        $order->save();

        $this->reequeueAutoAssign($order);
    }

    private function unassignDriverFields(Order $order, int $excludedUserId): void
    {
        if (Schema::hasColumn('orders', 'reassign_excluded_driver_user_id')) {
            $order->reassign_excluded_driver_user_id = $excludedUserId;
        }
        $order->assigned_driver_user_id = null;
        $order->assigned_driver_name = null;
        $order->assigned_driver_phone = null;
        $order->driver_assignment_expires_at = null;
    }

    private function resolveTimeoutSeconds(?Setting $settings): int
    {
        if ($settings && Schema::hasColumn('settings', 'driver_assignment_timeout_seconds')) {
            $s = (int) ($settings->driver_assignment_timeout_seconds ?? self::DEFAULT_ASSIGNMENT_TIMEOUT_SECONDS);
        } else {
            $s = self::DEFAULT_ASSIGNMENT_TIMEOUT_SECONDS;
        }
        if ($s < 15) {
            $s = 15;
        }
        if ($s > 3600) {
            $s = 3600;
        }

        return $s;
    }

    public function ordersHasAssignmentStateColumns(): bool
    {
        return Schema::hasTable('orders') && Schema::hasColumn('orders', 'driver_assignment_status');
    }

    /**
     * Smart dispatch among *free* drivers only (not currently carrying an active delivery).
     * Prefer nearest to restaurant (when coordinates exist), else lowest user id.
     */
    private function pickAvailableDriver(Order $order): ?User
    {
        $busyDriverIds = $this->driverUserIdsWithActiveAssignedOrders($order);

        $q = User::query()
            ->where('restaurant_id', $order->restaurant_id)
            ->whereRaw('lower(role) = ?', ['driver']);

        if (Schema::hasColumn('orders', 'reassign_excluded_driver_user_id')
            && $order->reassign_excluded_driver_user_id) {
            $q->where('id', '!=', (int) $order->reassign_excluded_driver_user_id);
        }

        if (Schema::hasColumn('users', 'is_active')) {
            $q->where('is_active', true);
        }
        if (Schema::hasColumn('users', 'is_available')) {
            $q->where('is_available', true);
        }
        if (count($busyDriverIds) > 0) {
            $q->whereNotIn('id', $busyDriverIds);
        }

        $candidates = $q->orderBy('id')->get();
        if ($candidates->isEmpty()) {
            return null;
        }

        $restaurant = Restaurant::query()->find($order->restaurant_id);
        $restLat = $this->readRestaurantCoord($restaurant, 'store_lat');
        $restLng = $this->readRestaurantCoord($restaurant, 'store_lng');

        $scored = [];
        $noDistance = [];

        foreach ($candidates as $u) {
            if (
                $restLat !== null
                && $restLng !== null
                && $this->userHasValidCurrentLocation($u)
            ) {
                $dLat = (float) $u->current_lat;
                $dLng = (float) $u->current_lng;
                $km = HaversineKm::distanceKm($dLat, $dLng, $restLat, $restLng);
                if ($km !== null) {
                    $scored[] = ['user' => $u, 'km' => $km];

                    continue;
                }
            }
            $noDistance[] = $u;
        }

        if (count($scored) > 0) {
            usort($scored, function (array $a, array $b): int {
                $dc = $a['km'] <=> $b['km'];
                if ($dc !== 0) {
                    return $dc;
                }

                return $a['user']->id <=> $b['user']->id;
            });

            return $scored[0]['user'];
        }

        if (count($noDistance) === 0) {
            return null;
        }

        usort($noDistance, function (User $a, User $b): int {
            return $a->id <=> $b->id;
        });

        return $noDistance[0];
    }

    /**
     * Driver user ids: one active or pending delivery per driver (exclude current order id).
     * Busy: pending (awaiting accept) OR mid-delivery (ready_for_delivery / out_for_delivery).
     *
     * @return list<int>
     */
    private function driverUserIdsWithActiveAssignedOrders(Order $order): array
    {
        if (! Schema::hasTable('orders')) {
            return [];
        }

        $q = Order::query()
            ->where('restaurant_id', $order->restaurant_id)
            ->where('id', '!=', $order->id)
            ->whereNotNull('assigned_driver_user_id')
            ->where(function ($q2) {
                $q2->whereIn('status', ['ready_for_delivery', 'out_for_delivery']);
                if (Schema::hasColumn('orders', 'driver_assignment_status')) {
                    $q2->orWhere('driver_assignment_status', 'pending');
                }
            });

        $ids = $q->pluck('assigned_driver_user_id')
            ->unique()
            ->values()
            ->all();

        return array_map('intval', $ids);
    }

    private function readRestaurantCoord(?Restaurant $r, string $col): ?float
    {
        if (! $r || ! Schema::hasColumn('restaurants', $col)) {
            return null;
        }
        $v = $r->{$col};
        if ($v === null || $v === '') {
            return null;
        }
        $f = (float) $v;

        return is_finite($f) ? $f : null;
    }

    private function userHasValidCurrentLocation(User $u): bool
    {
        if (! Schema::hasColumn('users', 'current_lat') || ! Schema::hasColumn('users', 'current_lng')) {
            return false;
        }
        if ($u->current_lat === null || $u->current_lng === null) {
            return false;
        }
        $lat = (float) $u->current_lat;
        $lng = (float) $u->current_lng;
        if (! is_finite($lat) || ! is_finite($lng)) {
            return false;
        }
        if ($lat < -90.0 || $lat > 90.0 || $lng < -180.0 || $lng > 180.0) {
            return false;
        }

        return true;
    }

    private function displayName(User $user): string
    {
        $n = trim((string) $user->name);

        return $n !== '' ? $n : 'Driver';
    }

    private function displayPhone(User $user): ?string
    {
        $p = trim((string) ($user->phone ?? ''));

        return $p === '' ? null : $p;
    }
}
