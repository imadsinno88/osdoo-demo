<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Restaurant;
use App\Models\Setting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class PaymentSettingsController extends Controller
{
    public function show(Request $request)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context not found for this user.',
            ], 422);
        }

        $settings = Setting::firstOrCreate(
            ['restaurant_id' => $restaurantId],
            [
                'cash' => true,
                'whish_money' => false,
                'monty_pay' => false,
                'montypay_enabled' => false,
                'montypay_merchant_id' => null,
                'montypay_api_key' => null,
                'montypay_webhook_secret' => null,
            ]
        );

        return response()->json([
            'success' => true,
            'settings' => [
                'cash' => (bool) ($settings->cash ?? true),
                'whish_money' => (bool) ($settings->whish_money ?? false),
                'monty_pay' => (bool) ($settings->monty_pay ?? false),
                'montypay_enabled' => (bool) ($settings->montypay_enabled ?? false),

                // canonical backend names
                'montypay_merchant_id' => (string) ($settings->montypay_merchant_id ?? ''),
                'montypay_api_key' => (string) ($settings->montypay_api_key ?? ''),
                'montypay_webhook_secret' => (string) ($settings->montypay_webhook_secret ?? ''),

                // backward-compatible aliases for older frontend naming
                'montypay_merchant_key' => (string) ($settings->montypay_merchant_id ?? ''),
                'montypay_password' => (string) ($settings->montypay_api_key ?? ''),
                'montypay_checkout_url' => (string) ($settings->montypay_webhook_secret ?? ''),

                'montypay_configured' => $this->isMontyConfigured($settings),
            ],
        ]);
    }

    public function store(Request $request)
    {
        $restaurantId = $this->resolveRestaurantId($request->user());

        if (!$restaurantId) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant context not found for this user.',
            ], 422);
        }

        $data = $request->validate([
            'cash' => ['nullable', 'boolean'],
            'whish_money' => ['nullable', 'boolean'],
            'monty_pay' => ['nullable', 'boolean'],
            'montypay_enabled' => ['nullable', 'boolean'],

            // canonical names
            'montypay_merchant_id' => ['nullable', 'string', 'max:255'],
            'montypay_api_key' => ['nullable', 'string', 'max:2000'],
            'montypay_webhook_secret' => ['nullable', 'string', 'max:2000'],

            // backward-compatible aliases
            'montypay_merchant_key' => ['nullable', 'string', 'max:255'],
            'montypay_password' => ['nullable', 'string', 'max:2000'],
            'montypay_checkout_url' => ['nullable', 'string', 'max:2000'],
        ]);

        $cash = (bool) ($data['cash'] ?? false);
        $whishMoney = (bool) ($data['whish_money'] ?? false);
        $montyPay = (bool) ($data['monty_pay'] ?? false);
        $montyEnabled = (bool) ($data['montypay_enabled'] ?? false);

        $merchantId = trim((string) (
            $data['montypay_merchant_id']
            ?? $data['montypay_merchant_key']
            ?? ''
        ));

        $apiKey = trim((string) (
            $data['montypay_api_key']
            ?? $data['montypay_password']
            ?? ''
        ));

        $checkoutUrl = trim((string) (
            $data['montypay_webhook_secret']
            ?? $data['montypay_checkout_url']
            ?? ''
        ));

        if (!$cash && !$whishMoney && !$montyPay) {
            return response()->json([
                'success' => false,
                'message' => 'At least one payment method must remain enabled.',
            ], 422);
        }

        if ($montyEnabled || $montyPay) {
            if ($merchantId === '' || $apiKey === '' || $checkoutUrl === '') {
                return response()->json([
                    'success' => false,
                    'message' => 'To enable MontyPay, Checkout URL, Merchant Key, and Password are all required.',
                    'errors' => [
                        'montypay_merchant_id' => $merchantId === '' ? ['Merchant Key is required.'] : [],
                        'montypay_api_key' => $apiKey === '' ? ['Password is required.'] : [],
                        'montypay_webhook_secret' => $checkoutUrl === '' ? ['Checkout URL is required.'] : [],
                    ],
                ], 422);
            }

            if (!$this->looksLikeUrl($checkoutUrl)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Checkout URL must be a valid URL.',
                    'errors' => [
                        'montypay_webhook_secret' => ['Checkout URL must start with http:// or https://'],
                    ],
                ], 422);
            }
        } else {
            $merchantId = $merchantId !== '' ? $merchantId : null;
            $apiKey = $apiKey !== '' ? $apiKey : null;
            $checkoutUrl = $checkoutUrl !== '' ? $checkoutUrl : null;
        }

        $settings = Setting::firstOrCreate([
            'restaurant_id' => $restaurantId,
        ]);

        $settings->cash = $cash;
        $settings->whish_money = $whishMoney;
        $settings->monty_pay = $montyPay;
        $settings->montypay_enabled = $montyEnabled && $montyPay;
        $settings->montypay_merchant_id = $merchantId;
        $settings->montypay_api_key = $apiKey;
        $settings->montypay_webhook_secret = $checkoutUrl;
        $settings->save();

        return response()->json([
            'success' => true,
            'message' => 'Payment settings saved successfully.',
            'settings' => [
                'cash' => (bool) $settings->cash,
                'whish_money' => (bool) $settings->whish_money,
                'monty_pay' => (bool) $settings->monty_pay,
                'montypay_enabled' => (bool) $settings->montypay_enabled,

                'montypay_merchant_id' => (string) ($settings->montypay_merchant_id ?? ''),
                'montypay_api_key' => (string) ($settings->montypay_api_key ?? ''),
                'montypay_webhook_secret' => (string) ($settings->montypay_webhook_secret ?? ''),

                'montypay_merchant_key' => (string) ($settings->montypay_merchant_id ?? ''),
                'montypay_password' => (string) ($settings->montypay_api_key ?? ''),
                'montypay_checkout_url' => (string) ($settings->montypay_webhook_secret ?? ''),

                'montypay_configured' => $this->isMontyConfigured($settings),
            ],
        ]);
    }

    private function isMontyConfigured(Setting $settings): bool
    {
        return
            !empty($settings->montypay_merchant_id) &&
            !empty($settings->montypay_api_key) &&
            !empty($settings->montypay_webhook_secret);
    }

    private function looksLikeUrl(string $value): bool
    {
        return filter_var($value, FILTER_VALIDATE_URL) !== false;
    }

    private function resolveRestaurantId($user): ?int
    {
        if (!$user) {
            return null;
        }

        if (!empty($user->restaurant_id)) {
            return (int) $user->restaurant_id;
        }

        if (Schema::hasColumn('restaurants', 'owner_id')) {
            $restaurantId = Restaurant::query()
                ->where('owner_id', $user->id)
                ->value('id');

            if ($restaurantId) {
                return (int) $restaurantId;
            }
        }

        if (Schema::hasColumn('restaurants', 'user_id')) {
            $restaurantId = Restaurant::query()
                ->where('user_id', $user->id)
                ->value('id');

            if ($restaurantId) {
                return (int) $restaurantId;
            }
        }

        return null;
    }
}