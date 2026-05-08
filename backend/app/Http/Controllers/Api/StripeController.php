<?php

namespace App\Http\Controllers\Api;

use App\Events\OrderUpdated;
use App\Events\PublicOrderTrackingUpdated;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Models\Plan;
use App\Models\PlatformSetting;
use App\Models\Restaurant;
use App\Models\Subscription;
use App\Support\ResolvesCurrency;
use App\Support\StripeCurrencySupport;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Database\QueryException;
use Stripe\Checkout\Session;
use Stripe\Customer as StripeCustomer;
use Stripe\Exception\SignatureVerificationException;
use Stripe\Stripe;
use Stripe\Webhook;
use Symfony\Component\HttpFoundation\Response;

class StripeController extends Controller
{
    use ResolvesCurrency;

    public function createCheckoutSession(Request $request)
    {
        $validated = $request->validate([
            'plan_id' => ['required', 'integer', 'exists:plans,id'],
            'restaurant_id' => ['nullable', 'integer', 'exists:restaurants,id'],
        ]);

        $restaurant = $this->resolveRestaurant($request, $validated['restaurant_id'] ?? null);

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found.',
            ], 404);
        }

        $plan = Plan::query()
            ->where('is_active', true)
            ->findOrFail($validated['plan_id']);
        $amount = max(0, (int) round(((float) $plan->price) * 100));

        if ($amount <= 0) {
            return response()->json([
                'success' => false,
                'message' => 'Stripe checkout requires a paid plan.',
            ], 422);
        }

        $secret = $this->stripeSecret();

        if (!$secret) {
            return response()->json([
                'success' => false,
                'message' => 'Stripe is not configured yet.',
            ], 422);
        }

        Stripe::setApiKey($secret);

        $origin = rtrim((string) ($request->headers->get('origin') ?: config('app.url')), '/');
        $successUrl = "{$origin}/dashboard/subscription?success=1";
        $cancelUrl = "{$origin}/dashboard/subscription?cancelled=1";
        $customerId = $this->resolveStripeCustomerId($restaurant);

        $sessionPayload = [
            'mode' => 'subscription',
            'payment_method_types' => ['card'],
            'line_items' => [[
                'price_data' => [
                    'currency' => strtolower($this->fallbackCurrencyCode()),
                    'unit_amount' => $amount,
                    'recurring' => [
                        'interval' => 'day',
                        'interval_count' => max(1, (int) $plan->duration_days),
                    ],
                    'product_data' => [
                        'name' => $plan->name,
                        'description' => "{$plan->duration_days} day restaurant subscription",
                    ],
                ],
                'quantity' => 1,
            ]],
            'success_url' => $successUrl,
            'cancel_url' => $cancelUrl,
            'metadata' => [
                'type' => 'platform_subscription',
                'plan_id' => (string) $plan->id,
                'restaurant_id' => (string) $restaurant->id,
            ],
            'subscription_data' => [
                'metadata' => [
                    'type' => 'platform_subscription',
                    'plan_id' => (string) $plan->id,
                    'restaurant_id' => (string) $restaurant->id,
                ],
            ],
        ];

        if ($customerId) {
            $sessionPayload['customer'] = $customerId;
        } else {
            $sessionPayload['customer_email'] = $restaurant->email ?: $request->user()?->email;
        }

        $session = Session::create($sessionPayload);

        return response()->json([
            'success' => true,
            'session_url' => $session->url,
        ]);
    }

    public function webhook(Request $request)
    {
        $payload = $request->getContent();
        $signature = $request->header('Stripe-Signature');
        $webhookSecret = $this->stripeWebhookSecret();

        if (! $webhookSecret) {
            Log::error('Stripe webhook secret is missing; unsigned webhook processing refused.', [
                'env' => app()->environment(),
            ]);

            if (! app()->environment(['local', 'testing']) || ! (bool) config('app.debug')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Stripe webhook is not configured.',
                ], Response::HTTP_BAD_REQUEST);
            }
        }

        try {
            $event = $webhookSecret
                ? Webhook::constructEvent($payload, $signature, $webhookSecret)
                : json_decode($payload, false, 512, JSON_THROW_ON_ERROR);
        } catch (SignatureVerificationException|\JsonException|\UnexpectedValueException $exception) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid Stripe webhook payload.',
            ], Response::HTTP_BAD_REQUEST);
        }

        if (!$this->claimStripeWebhookEvent($event)) {
            return response()->json(['success' => true]);
        }

        match ($event->type ?? null) {
            'checkout.session.completed' => $this->handleCheckoutSessionCompleted($event->data->object ?? null),
            'invoice.payment_succeeded' => $this->handleInvoicePaymentSucceeded($event->data->object ?? null),
            'invoice.payment_failed' => $this->handleInvoicePaymentFailed($event->data->object ?? null),
            'customer.subscription.deleted' => $this->handleSubscriptionDeleted($event->data->object ?? null),
            default => null,
        };

        return response()->json(['success' => true]);
    }

    private function claimStripeWebhookEvent($event): bool
    {
        $eventId = (string) ($event->id ?? '');

        if ($eventId === '' || !Schema::hasTable('stripe_webhook_events')) {
            return true;
        }

        try {
            DB::table('stripe_webhook_events')->insert([
                'event_id' => $eventId,
                'event_type' => (string) ($event->type ?? ''),
                'processed_at' => now(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return true;
        } catch (QueryException $exception) {
            return false;
        }
    }

    private function handleCheckoutSessionCompleted($session): void
    {
        $metadata = $session->metadata ?? null;
        $type = (string) ($metadata->type ?? '');

        if ($type === 'platform_subscription') {
            $planId = isset($metadata->plan_id) ? (int) $metadata->plan_id : null;
            $restaurantId = isset($metadata->restaurant_id) ? (int) $metadata->restaurant_id : null;

            if (!$planId || !$restaurantId) {
                return;
            }

            $plan = Plan::query()->find($planId);
            $restaurant = Restaurant::query()->find($restaurantId);

            if (!$plan || !$restaurant) {
                return;
            }

            $stripeSubscriptionId = (string) ($session->subscription ?? '');

            if (
                $stripeSubscriptionId !== '' &&
                Subscription::query()->where('stripe_subscription_id', $stripeSubscriptionId)->exists()
            ) {
                return;
            }

            $this->createOrExtendSubscription(
                $restaurant,
                $plan,
                'stripe',
                strtolower((string) ($session->payment_status ?? 'paid')) ?: 'paid',
                (string) ($session->customer ?? ''),
                $stripeSubscriptionId
            );

            return;
        }

        if ($type === 'restaurant_order_payment') {
            $orderId = isset($metadata->order_id) ? (int) $metadata->order_id : null;
            if (!$orderId) {
                return;
            }

            $order = Order::query()->find($orderId);
            if (!$order) {
                return;
            }

            $this->markOrderPaidFromStripe($order, $session);
        }
    }

    private function handleInvoicePaymentSucceeded($invoice): void
    {
        $stripeSubscriptionId = (string) ($invoice->subscription ?? '');
        $stripeInvoiceId = (string) ($invoice->id ?? '');

        if ($stripeSubscriptionId === '') {
            return;
        }

        $subscription = Subscription::query()
            ->with('plan', 'restaurant')
            ->where('stripe_subscription_id', $stripeSubscriptionId)
            ->latest()
            ->first();

        if (!$subscription) {
            return;
        }

        if ((string) ($invoice->billing_reason ?? '') === 'subscription_create') {
            $subscription->update([
                'payment_status' => 'paid',
                'stripe_latest_invoice_id' => $stripeInvoiceId ?: $subscription->stripe_latest_invoice_id,
            ]);
            return;
        }

        if ($stripeInvoiceId !== '' && $subscription->stripe_latest_invoice_id === $stripeInvoiceId) {
            return;
        }

        $plan = $subscription->plan;
        $restaurant = $subscription->restaurant;

        if (!$plan || !$restaurant) {
            return;
        }

        $this->createOrExtendSubscription(
            $restaurant,
            $plan,
            'stripe',
            'paid',
            (string) ($invoice->customer ?? $subscription->stripe_customer_id ?? ''),
            $stripeSubscriptionId,
            $stripeInvoiceId
        );
    }

    private function handleInvoicePaymentFailed($invoice): void
    {
        $stripeSubscriptionId = (string) ($invoice->subscription ?? '');

        if ($stripeSubscriptionId === '') {
            return;
        }

        Subscription::query()
            ->where('stripe_subscription_id', $stripeSubscriptionId)
            ->latest()
            ->first()
            ?->update(['payment_status' => 'failed']);
    }

    private function handleSubscriptionDeleted($stripeSubscription): void
    {
        $stripeSubscriptionId = (string) ($stripeSubscription->id ?? '');

        if ($stripeSubscriptionId === '') {
            return;
        }

        Subscription::query()
            ->where('stripe_subscription_id', $stripeSubscriptionId)
            ->update([
                'status' => 'cancelled',
                'auto_renew' => false,
            ]);
    }

    private function markOrderPaidFromStripe(Order $order, $session): void
    {
        $reference = (string) ($session->payment_intent ?? $session->id ?? '');
        $sessionCurrency = StripeCurrencySupport::normalize((string) ($session->currency ?? ''));
        $transaction = PaymentTransaction::query()
            ->where('order_id', $order->id)
            ->where('provider', 'stripe_connect')
            ->latest()
            ->first();

        if (!$transaction) {
            $currency = $sessionCurrency !== ''
                ? $sessionCurrency
                : StripeCurrencySupport::normalize($this->resolveOrderCurrencyCode($order, null));
            $transaction = PaymentTransaction::query()->create([
                'restaurant_id' => $order->restaurant_id,
                'order_id' => $order->id,
                'payment_method' => 'card',
                'provider' => 'stripe_connect',
                'status' => 'paid',
                'amount' => $order->total ?? 0,
                'currency' => $currency,
                'reference' => $reference,
                'meta' => [],
            ]);
        }

        $meta = is_array($transaction->meta) ? $transaction->meta : [];
        $meta['stripe_checkout_session_id'] = (string) ($session->id ?? '');
        $meta['stripe_payment_status'] = (string) ($session->payment_status ?? 'paid');
        $currency = $sessionCurrency !== ''
            ? $sessionCurrency
            : StripeCurrencySupport::normalize($this->resolveOrderCurrencyCode($order, $transaction));

        $transaction->update([
            'status' => 'paid',
            'currency' => $currency,
            'reference' => $reference ?: $transaction->reference,
            'meta' => $meta,
            'verified_at' => $transaction->verified_at ?: now(),
        ]);

        if ((string) $order->payment_status !== 'paid') {
            $order->update(['payment_status' => 'paid']);
        }

        $order->refresh();
        event(new OrderUpdated($order));
        event(new PublicOrderTrackingUpdated($order));
    }

    private function createOrExtendSubscription(
        Restaurant $restaurant,
        Plan $plan,
        string $paymentProvider,
        string $paymentStatus,
        ?string $stripeCustomerId = null,
        ?string $stripeSubscriptionId = null,
        ?string $stripeInvoiceId = null
    ): Subscription {
        return DB::transaction(function () use (
            $restaurant,
            $plan,
            $paymentProvider,
            $paymentStatus,
            $stripeCustomerId,
            $stripeSubscriptionId,
            $stripeInvoiceId
        ) {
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
                'auto_renew' => $paymentProvider === 'stripe',
                'payment_provider' => $paymentProvider,
                'payment_status' => $paymentStatus,
                'reminder_before_days' => 3,
                'stripe_customer_id' => $stripeCustomerId ?: null,
                'stripe_subscription_id' => $stripeSubscriptionId ?: null,
                'stripe_latest_invoice_id' => $stripeInvoiceId ?: null,
            ]);
        });
    }

    private function resolveStripeCustomerId(Restaurant $restaurant): ?string
    {
        $subscription = Subscription::query()
            ->where('restaurant_id', $restaurant->id)
            ->whereNotNull('stripe_customer_id')
            ->latest()
            ->first();

        if ($subscription?->stripe_customer_id) {
            return $subscription->stripe_customer_id;
        }

        $customer = StripeCustomer::create([
            'name' => $restaurant->name,
            'email' => $restaurant->email ?: null,
            'metadata' => [
                'restaurant_id' => (string) $restaurant->id,
            ],
        ]);

        return $customer->id;
    }

    private function resolveRestaurant(Request $request, ?int $restaurantId): ?Restaurant
    {
        $user = $request->user();

        if (!$user) {
            return null;
        }

        $role = strtolower(str_replace('-', '_', (string) $user->role));

        if ($restaurantId && in_array($role, ['admin', 'super_admin'], true)) {
            return Restaurant::query()->find($restaurantId);
        }

        if (!empty($user->restaurant_id)) {
            return Restaurant::query()->find($user->restaurant_id);
        }

        return null;
    }

    private function stripeSecret(): ?string
    {
        $settingsSecret = PlatformSetting::current()->stripe_secret_key;

        return $settingsSecret ?: config('services.stripe.secret');
    }

    private function stripeWebhookSecret(): ?string
    {
        $settingsSecret = PlatformSetting::current()->stripe_webhook_secret;

        return $settingsSecret ?: config('services.stripe.webhook_secret');
    }
}
