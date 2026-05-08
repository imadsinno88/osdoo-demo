<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Plan;
use App\Models\PlatformSetting;
use App\Models\Restaurant;
use App\Models\Subscription;
use App\Support\ResolvesCurrency;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Stripe\Stripe;

class SubscriptionController extends Controller
{
    use ResolvesCurrency;

    public function current(Request $request)
    {
        $restaurant = $this->resolveRestaurant($request);

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found.',
            ], 404);
        }

        $subscription = $this->currentSubscription($restaurant);

        return response()->json([
            'success' => true,
            'subscription' => $subscription
                ? $this->serializeSubscription($subscription)
                : null,
            'status' => $subscription ? $this->effectiveStatus($subscription) : 'none',
        ]);
    }

    public function subscribe(Request $request)
    {
        $restaurant = $this->resolveRestaurant($request);

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found.',
            ], 404);
        }

        $validated = $request->validate([
            'plan_id' => ['required', 'integer', 'exists:plans,id'],
        ]);

        $plan = Plan::query()
            ->where('is_active', true)
            ->findOrFail($validated['plan_id']);

        $subscription = DB::transaction(function () use ($restaurant, $plan) {
            $activeSubscription = Subscription::query()
                ->where('restaurant_id', $restaurant->id)
                ->where('status', 'active')
                ->where('end_date', '>', Carbon::now())
                ->orderByDesc('end_date')
                ->lockForUpdate()
                ->first();

            $startDate = $activeSubscription
                ? $activeSubscription->end_date->copy()
                : Carbon::now();

            return Subscription::query()->create([
                'restaurant_id' => $restaurant->id,
                'plan_id' => $plan->id,
                'start_date' => $startDate,
                'end_date' => $startDate->copy()->addDays((int) $plan->duration_days),
                'status' => 'active',
                'auto_renew' => false,
                'payment_provider' => 'manual',
                'payment_status' => 'paid',
                'reminder_before_days' => 3,
            ]);
        });

        return response()->json([
            'success' => true,
            'message' => 'Subscription added successfully.',
            'subscription' => $this->serializeSubscription($subscription->load('plan')),
        ], 201);
    }

    public function cancelAutoRenew(Request $request)
    {
        $restaurant = $this->resolveRestaurant($request);

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found.',
            ], 404);
        }

        $subscription = $this->currentSubscription($restaurant);

        if (!$subscription) {
            return response()->json([
                'success' => false,
                'message' => 'No subscription found.',
            ], 404);
        }

        if ($subscription->stripe_subscription_id) {
            $secret = PlatformSetting::current()->stripe_secret_key ?: config('services.stripe.secret');

            if ($secret) {
                Stripe::setApiKey($secret);
                \Stripe\Subscription::update($subscription->stripe_subscription_id, [
                    'cancel_at_period_end' => true,
                ]);
            }
        }

        $subscription->update([
            'auto_renew' => false,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Auto-renew has been cancelled.',
            'subscription' => $this->serializeSubscription($subscription->fresh('plan')),
        ]);
    }

    private function currentSubscription(Restaurant $restaurant): ?Subscription
    {
        $subscription = Subscription::query()
            ->with('plan')
            ->where('restaurant_id', $restaurant->id)
            ->orderByDesc('end_date')
            ->first();

        if ($subscription && $subscription->status === 'active' && $subscription->end_date <= Carbon::now()) {
            $subscription->update(['status' => 'expired']);
            $subscription->status = 'expired';
        }

        return $subscription;
    }

    private function serializeSubscription(Subscription $subscription): array
    {
        $subscription->loadMissing('plan');
        $status = $this->effectiveStatus($subscription);
        $daysRemaining = $status === 'active'
            ? max(0, Carbon::now()->diffInDays($subscription->end_date, false))
            : 0;
        $reminderBeforeDays = (int) ($subscription->reminder_before_days ?? 3);

        return [
            'id' => $subscription->id,
            'restaurant_id' => $subscription->restaurant_id,
            'plan_id' => $subscription->plan_id,
            'start_date' => $subscription->start_date,
            'end_date' => $subscription->end_date,
            'status' => $status,
            'days_remaining' => $daysRemaining,
            'auto_renew' => (bool) ($subscription->auto_renew ?? false),
            'payment_provider' => $subscription->payment_provider,
            'payment_status' => $subscription->payment_status,
            'reminder_before_days' => $reminderBeforeDays,
            'reminder_due' => $status === 'active' && $daysRemaining <= $reminderBeforeDays,
            'stripe_customer_id' => $subscription->stripe_customer_id,
            'stripe_subscription_id' => $subscription->stripe_subscription_id,
            'plan' => $subscription->plan ? [
                'id' => $subscription->plan->id,
                'name' => $subscription->plan->name,
                'price' => (float) $subscription->plan->price,
                'currency' => $this->fallbackCurrencyCode(),
                'duration_days' => (int) $subscription->plan->duration_days,
                'features' => is_array($subscription->plan->features)
                    ? $subscription->plan->features
                    : [],
                'is_active' => (bool) $subscription->plan->is_active,
            ] : null,
        ];
    }

    private function effectiveStatus(Subscription $subscription): string
    {
        if ($subscription->status === 'cancelled') {
            return 'cancelled';
        }

        if ($subscription->status === 'active' && $subscription->end_date > Carbon::now()) {
            return 'active';
        }

        return 'expired';
    }

    private function resolveRestaurant(Request $request): ?Restaurant
    {
        $user = $request->user();

        if (!$user) {
            return null;
        }

        if (!empty($user->restaurant_id)) {
            $restaurant = Restaurant::query()->find($user->restaurant_id);
            if ($restaurant) {
                return $restaurant;
            }
        }

        if (Schema::hasColumn('restaurants', 'owner_id')) {
            $restaurant = Restaurant::query()->where('owner_id', $user->id)->first();
            if ($restaurant) {
                return $restaurant;
            }
        }

        if (Schema::hasColumn('restaurants', 'user_id')) {
            $restaurant = Restaurant::query()->where('user_id', $user->id)->first();
            if ($restaurant) {
                return $restaurant;
            }
        }

        return null;
    }
}
