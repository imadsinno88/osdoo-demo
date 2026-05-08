<?php

namespace App\Support;

final class VatSupport
{
    public static function resolveConfig(mixed $settings): array
    {
        $enabled = (bool) ($settings?->enable_vat ?? false);
        $percentage = max(0.0, min(100.0, (float) ($settings?->vat_percentage ?? 0.0)));
        $label = trim((string) ($settings?->vat_label ?? 'VAT'));
        $included = (bool) ($settings?->vat_included_in_prices ?? false);

        if ($label === '') {
            $label = 'VAT';
        }

        return [
            'vat_enabled' => $enabled,
            'vat_percentage' => $percentage,
            'vat_label' => $label,
            'vat_included_in_prices' => $included,
        ];
    }

    public static function calculate(
        float $subtotal,
        float $deliveryFee,
        bool $vatEnabled,
        float $vatPercentage,
        bool $vatIncludedInPrices
    ): array {
        $safeSubtotal = round(max(0.0, $subtotal), 2);
        $safeDeliveryFee = round(max(0.0, $deliveryFee), 2);
        $safePercent = max(0.0, min(100.0, $vatPercentage));
        $rate = $safePercent / 100.0;

        $subtotalBeforeVat = $safeSubtotal;
        $totalBeforeVat = round($safeSubtotal + $safeDeliveryFee, 2);
        $vatAmount = 0.0;
        $total = $totalBeforeVat;

        if ($vatEnabled && $safePercent > 0) {
            if ($vatIncludedInPrices) {
                $vatAmount = round($safeSubtotal - ($safeSubtotal / (1 + $rate)), 2);
                $total = $totalBeforeVat;
            } else {
                $vatAmount = round($safeSubtotal * $rate, 2);
                $total = round($totalBeforeVat + $vatAmount, 2);
            }
        }

        return [
            'subtotal_before_vat' => $subtotalBeforeVat,
            'total_before_vat' => $totalBeforeVat,
            'vat_amount' => $vatAmount,
            'total' => $total,
        ];
    }
}

