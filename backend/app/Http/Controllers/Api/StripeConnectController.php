<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PlatformSetting;
use App\Models\Restaurant;
use Illuminate\Http\Request;
use Stripe\Account;
use Stripe\AccountLink;
use Stripe\Stripe;

class StripeConnectController extends Controller
{
    public function connect(Request $request)
    {
        $restaurant = $this->resolveRestaurant($request);

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found.',
            ], 404);
        }

        $secret = $this->stripeSecret();

        if (!$secret) {
            return response()->json([
                'success' => false,
                'message' => 'Stripe is not configured yet.',
            ], 422);
        }

        Stripe::setApiKey($secret);

        if (!$restaurant->stripe_account_id) {
            $account = Account::create([
                'type' => 'express',
                'country' => config('services.stripe.connect_country', 'US'),
                'email' => $restaurant->email ?: $request->user()?->email,
                'capabilities' => [
                    'card_payments' => ['requested' => true],
                    'transfers' => ['requested' => true],
                ],
                'metadata' => [
                    'restaurant_id' => (string) $restaurant->id,
                ],
            ]);

            $restaurant->forceFill([
                'stripe_account_id' => $account->id,
                'stripe_charges_enabled' => (bool) ($account->charges_enabled ?? false),
                'stripe_details_submitted' => (bool) ($account->details_submitted ?? false),
            ])->save();
        }

        return response()->json([
            'success' => true,
            'stripe' => $this->serializeStatus($restaurant->fresh()),
        ]);
    }

    public function onboardingLink(Request $request)
    {
        $restaurant = $this->resolveRestaurant($request);

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found.',
            ], 404);
        }

        if (!$restaurant->stripe_account_id) {
            $connectResponse = $this->connect($request);

            if ($connectResponse->getStatusCode() >= 400) {
                return $connectResponse;
            }

            $restaurant = $restaurant->fresh();
        }

        $secret = $this->stripeSecret();

        if (!$secret) {
            return response()->json([
                'success' => false,
                'message' => 'Stripe is not configured yet.',
            ], 422);
        }

        if (!$restaurant->stripe_account_id) {
            return response()->json([
                'success' => false,
                'message' => 'Stripe account could not be created.',
            ], 422);
        }

        Stripe::setApiKey($secret);

        $origin = rtrim((string) ($request->headers->get('origin') ?: config('app.url')), '/');
        $returnUrl = "{$origin}/dashboard/settings?stripe_connect=return";
        $refreshUrl = "{$origin}/dashboard/settings?stripe_connect=refresh";

        $link = AccountLink::create([
            'account' => $restaurant->stripe_account_id,
            'refresh_url' => $refreshUrl,
            'return_url' => $returnUrl,
            'type' => 'account_onboarding',
        ]);

        return response()->json([
            'success' => true,
            'url' => $link->url,
        ]);
    }

    public function status(Request $request)
    {
        $restaurant = $this->resolveRestaurant($request);

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found.',
            ], 404);
        }

        if (!$restaurant->stripe_account_id) {
            return response()->json([
                'success' => true,
                'message' => 'Stripe account is not connected yet.',
                'stripe' => $this->serializeStatus($restaurant),
            ]);
        }

        $sync = $this->syncStatus($restaurant);

        if (!$sync['success']) {
            return response()->json([
                'success' => false,
                'message' => $sync['message'],
                'stripe' => $this->serializeStatus($restaurant->fresh()),
            ], $sync['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Stripe account status refreshed.',
            'stripe' => $this->serializeStatus($sync['restaurant']),
            'refreshed_at' => now()->toIso8601String(),
        ]);
    }

    private function syncStatus(Restaurant $restaurant): array
    {
        if (!$restaurant->stripe_account_id) {
            return [
                'success' => true,
                'restaurant' => $restaurant,
            ];
        }

        $secret = $this->stripeSecret();

        if (!$secret) {
            return [
                'success' => false,
                'status' => 422,
                'message' => 'Stripe is not configured yet.',
            ];
        }

        try {
            Stripe::setApiKey($secret);
            $account = Account::retrieve($restaurant->stripe_account_id);

            $restaurant->forceFill([
                'stripe_charges_enabled' => (bool) ($account->charges_enabled ?? false),
                'stripe_details_submitted' => (bool) ($account->details_submitted ?? false),
            ])->save();

            return [
                'success' => true,
                'restaurant' => $restaurant->fresh(),
            ];
        } catch (\Throwable $e) {
            return [
                'success' => false,
                'status' => 502,
                'message' => 'Unable to refresh Stripe account status. Please try again.',
            ];
        }
    }

    private function serializeStatus(Restaurant $restaurant): array
    {
        return [
            'stripe_account_id' => $restaurant->stripe_account_id,
            'charges_enabled' => (bool) $restaurant->stripe_charges_enabled,
            'details_submitted' => (bool) $restaurant->stripe_details_submitted,
            'connected' => (bool) $restaurant->stripe_account_id,
        ];
    }

    private function resolveRestaurant(Request $request): ?Restaurant
    {
        $user = $request->user();

        if (!$user) {
            return null;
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
}
