<?php

namespace App\Support;

use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Models\Setting;
use App\Models\SystemSetting;

trait ResolvesCurrency
{
    protected function normalizeCurrencyCode(?string $value, ?string $fallback = null): string
    {
        $normalized = strtoupper(trim((string) $value));

        if ($normalized !== '') {
            return $normalized;
        }

        $resolvedFallback = strtoupper(trim((string) ($fallback ?? 'USD')));

        return $resolvedFallback !== '' ? $resolvedFallback : 'USD';
    }

    protected function fallbackCurrencyCode(): string
    {
        $systemCurrency = null;

        if (class_exists(SystemSetting::class)) {
            $systemCurrency = SystemSetting::query()->value('currency');
        }

        return $this->normalizeCurrencyCode($systemCurrency, 'USD');
    }

    protected function resolveSettingsCurrency(mixed $settings = null): string
    {
        return $this->normalizeCurrencyCode(
            $settings?->base_currency ?: $settings?->currency,
            $this->fallbackCurrencyCode()
        );
    }

    protected function resolveRestaurantCurrencyCode(?int $restaurantId): string
    {
        if (! $restaurantId) {
            return $this->fallbackCurrencyCode();
        }

        $settings = Setting::query()
            ->where('restaurant_id', $restaurantId)
            ->first();

        return $this->resolveSettingsCurrency($settings);
    }

    protected function resolveTransactionCurrencyCode(
        ?PaymentTransaction $transaction = null,
        ?int $restaurantId = null,
        mixed $settings = null
    ): string {
        $transactionCurrency = $this->normalizeCurrencyCode(
            $transaction?->currency,
            ''
        );

        if ($transactionCurrency !== '') {
            return $transactionCurrency;
        }

        if ($settings !== null) {
            return $this->resolveSettingsCurrency($settings);
        }

        if ($restaurantId) {
            return $this->resolveRestaurantCurrencyCode($restaurantId);
        }

        return $this->fallbackCurrencyCode();
    }

    protected function resolveOrderCurrencyCode(
        Order $order,
        ?PaymentTransaction $latestPaymentTransaction = null,
        mixed $settings = null
    ): string {
        $transaction = $latestPaymentTransaction;

        if (! $transaction) {
            $transaction = PaymentTransaction::query()
                ->where('order_id', $order->id)
                ->latest()
                ->first();
        }

        if ($transaction) {
            return $this->resolveTransactionCurrencyCode(
                $transaction,
                $order->restaurant_id ? (int) $order->restaurant_id : null,
                $settings
            );
        }

        if ($settings !== null) {
            return $this->resolveSettingsCurrency($settings);
        }

        return $this->resolveRestaurantCurrencyCode(
            $order->restaurant_id ? (int) $order->restaurant_id : null
        );
    }
}
