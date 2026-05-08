<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Promo Code — per-restaurant discount record.
 *
 * Intentionally thin: every business decision (expiry, min_order,
 * usage_limit, capping) is enforced by `PromoController::apply()`
 * at request time. This model only exposes safe Eloquent access.
 */
class PromoCode extends Model
{
    protected $fillable = [
        'restaurant_id',
        'code',
        'type',
        'value',
        'min_order',
        'max_discount',
        'expires_at',
        'usage_limit',
        'used_count',
        'is_active',
    ];

    protected $casts = [
        'value' => 'float',
        'min_order' => 'float',
        'max_discount' => 'float',
        'expires_at' => 'datetime',
        'usage_limit' => 'integer',
        'used_count' => 'integer',
        'is_active' => 'boolean',
    ];

    public function restaurant(): BelongsTo
    {
        return $this->belongsTo(Restaurant::class);
    }

    /**
     * Convenience helper for date-based invalidation. Returns true
     * only when `expires_at` is set AND already in the past. A null
     * `expires_at` means "never expires".
     */
    public function isExpired(): bool
    {
        if (!$this->expires_at) {
            return false;
        }

        return $this->expires_at->lessThanOrEqualTo(Carbon::now());
    }

    /**
     * Whether further applications are still allowed by the usage
     * limit. Null limit means unlimited.
     */
    public function hasRemainingUses(): bool
    {
        if ($this->usage_limit === null) {
            return true;
        }

        return $this->used_count < $this->usage_limit;
    }

    /**
     * Resolve and validate a promo code for a given restaurant + subtotal.
     *
     * Returns a normalized result envelope so BOTH the preview endpoint
     * (`PromoController@apply`) and the real redemption path
     * (`PublicOrderController@store`) share identical rules. Callers
     * decide what to do with the result (render a message, persist the
     * discount, etc.) — this method does NOT mutate any state.
     *
     * Result shape:
     *
     *     [
     *       'status'       => 'ok' | 'missing' | 'not_found' | 'inactive'
     *                         | 'expired' | 'limit' | 'min_order',
     *       'message'      => string|null,
     *       'promo'        => PromoCode|null,
     *       'discount'     => float (always rounded to 2dp),
     *       'subtotal'     => float (normalised),
     *       'final_total'  => float (subtotal - discount, floor 0),
     *       'http_status'  => int   (422 / 404 / 200 — convenience),
     *     ]
     */
    public static function resolveForApply(
        int $restaurantId,
        ?string $code,
        float $subtotal
    ): array {
        $normalizedCode = strtoupper(trim((string) $code));
        $subtotal = round(max(0.0, $subtotal), 2);

        if ($normalizedCode === '') {
            return [
                'status' => 'missing',
                'message' => 'Missing promo code.',
                'promo' => null,
                'discount' => 0.0,
                'subtotal' => $subtotal,
                'final_total' => $subtotal,
                'http_status' => 422,
            ];
        }

        $promo = static::query()
            ->where('restaurant_id', $restaurantId)
            ->whereRaw('UPPER(code) = ?', [$normalizedCode])
            ->first();

        if (!$promo) {
            return [
                'status' => 'not_found',
                'message' => 'Promo code not found.',
                'promo' => null,
                'discount' => 0.0,
                'subtotal' => $subtotal,
                'final_total' => $subtotal,
                'http_status' => 404,
            ];
        }

        if (!$promo->is_active) {
            return [
                'status' => 'inactive',
                'message' => 'This promo code is no longer active.',
                'promo' => $promo,
                'discount' => 0.0,
                'subtotal' => $subtotal,
                'final_total' => $subtotal,
                'http_status' => 422,
            ];
        }

        if ($promo->isExpired()) {
            return [
                'status' => 'expired',
                'message' => 'This promo code has expired.',
                'promo' => $promo,
                'discount' => 0.0,
                'subtotal' => $subtotal,
                'final_total' => $subtotal,
                'http_status' => 422,
            ];
        }

        if (!$promo->hasRemainingUses()) {
            return [
                'status' => 'limit',
                'message' => 'This promo code has reached its usage limit.',
                'promo' => $promo,
                'discount' => 0.0,
                'subtotal' => $subtotal,
                'final_total' => $subtotal,
                'http_status' => 422,
            ];
        }

        $minOrder = $promo->min_order !== null ? (float) $promo->min_order : null;
        if ($minOrder !== null && $subtotal < $minOrder) {
            return [
                'status' => 'min_order',
                'message' => sprintf(
                    'Minimum order of $%s required for this promo.',
                    number_format($minOrder, 2)
                ),
                'promo' => $promo,
                'discount' => 0.0,
                'subtotal' => $subtotal,
                'final_total' => $subtotal,
                'http_status' => 422,
            ];
        }

        $type = strtolower(trim((string) $promo->type));
        if (!in_array($type, ['percent', 'fixed'], true)) {
            $type = 'percent';
        }
        $value = max(0.0, (float) $promo->value);

        if ($type === 'percent') {
            $percent = min(100.0, $value);
            $discount = $subtotal * ($percent / 100.0);
        } else {
            $discount = $value;
        }

        if ($promo->max_discount !== null) {
            $cap = max(0.0, (float) $promo->max_discount);
            if ($discount > $cap) {
                $discount = $cap;
            }
        }

        if ($discount > $subtotal) {
            $discount = $subtotal;
        }

        $discount = round($discount, 2);
        $finalTotal = round(max(0.0, $subtotal - $discount), 2);

        return [
            'status' => 'ok',
            'message' => 'Promo applied.',
            'promo' => $promo,
            'discount' => $discount,
            'subtotal' => $subtotal,
            'final_total' => $finalTotal,
            'http_status' => 200,
        ];
    }
}
