<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * POS Phase 1 — validation rules for owner-side POS order creation.
 *
 * Strict scope (Phase 1):
 *   - Payment method: cash only.
 *   - Payment status: paid or unpaid only.
 *   - No card / whish_money in this step.
 *   - No delivery fee, no address, no public slug.
 *
 * The restaurant context and cross-tenant safety are enforced by
 * PosOrderController + PosOrderBuilder, not here.
 */
class StorePosOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        // Final authorization (restaurant scope, role, feature flag) is handled
        // in the controller. Any authenticated Sanctum user reaches this point.
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.id' => ['required', 'integer', 'exists:items,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:100'],
            'items.*.selected_options' => ['nullable', 'array'],
            'items.*.selected_options.*.id' => ['nullable', 'integer'],

            'payment_method' => ['required', 'in:cash'],
            'payment_status' => ['required', 'in:paid,unpaid'],

            'cash_received' => ['nullable', 'numeric', 'min:0'],
            'discount_type' => ['nullable', 'in:fixed,percent'],
            'discount_value' => ['nullable', 'numeric', 'min:0'],

            'customer_id' => ['nullable', 'integer'],
            'customer_name' => ['nullable', 'string', 'max:255'],
            'customer_phone' => ['nullable', 'string', 'max:60'],
            'customer_address' => ['nullable', 'string', 'max:1000'],
            'delivery_notes' => ['nullable', 'string', 'max:1000'],
            'delivery_type' => ['nullable', 'in:table,pickup,delivery'],
            'table_label' => ['nullable', 'string', 'max:50'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
