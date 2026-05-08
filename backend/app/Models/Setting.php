<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Setting extends Model
{
    protected $fillable = [
        'restaurant_id',
        'restaurant_name',
        'logo',
        'phone',
        'address',
        'currency',
        'delivery_fee',
        'delivery_price_per_km',
        'minimum_delivery_fee',
        'max_delivery_distance_km',
        'delivery_zones',
        'min_order',
        'cash',
        'whish_money',
        'monty_pay',
        'montypay_enabled',
        'montypay_merchant_id',
        'montypay_api_key',
        'montypay_webhook_secret',
        'accepts_orders',
        'enable_delivery',
        'enable_pickup',
        'enable_table_order',
        'is_open',
        // Currency System — Phase C1 (Foundation). Additive only; no
        // existing calculation/order/payment logic reads these yet.
        'base_currency',
        'secondary_currency',
        'show_secondary_currency',
        'exchange_rate',
        // POS Settings — receipt & print preferences. Additive only;
        // consumed by the POS receipt modal on the frontend.
        'receipt_width',
        'show_receipt_logo',
        'auto_print_receipt',
        'auto_assign_delivery_orders',
        'manual_assign_delivery_orders',
        'driver_earning_mode',
        'driver_fixed_earning',
        'driver_earning_percentage',
        'google_maps_api_key',
        'enable_map_picker',
        'enable_vat',
        'vat_percentage',
        'vat_label',
        'vat_included_in_prices',
    ];

    protected $casts = [
        'delivery_fee' => 'decimal:2',
        'delivery_price_per_km' => 'decimal:4',
        'minimum_delivery_fee' => 'decimal:2',
        'max_delivery_distance_km' => 'decimal:2',
        'delivery_zones' => 'array',
        'min_order' => 'decimal:2',
        'cash' => 'boolean',
        'whish_money' => 'boolean',
        'monty_pay' => 'boolean',
        'montypay_enabled' => 'boolean',
        'montypay_api_key' => 'encrypted',
        'montypay_webhook_secret' => 'encrypted',
        'accepts_orders' => 'boolean',
        'enable_delivery' => 'boolean',
        'enable_pickup' => 'boolean',
        'enable_table_order' => 'boolean',
        'is_open' => 'boolean',
        'show_secondary_currency' => 'boolean',
        'exchange_rate' => 'decimal:4',
        'show_receipt_logo' => 'boolean',
        'auto_print_receipt' => 'boolean',
        'auto_assign_delivery_orders' => 'boolean',
        'manual_assign_delivery_orders' => 'boolean',
        'driver_fixed_earning' => 'decimal:2',
        'driver_earning_percentage' => 'decimal:2',
        'enable_map_picker' => 'boolean',
        'enable_vat' => 'boolean',
        'vat_percentage' => 'decimal:4',
        'vat_included_in_prices' => 'boolean',
    ];

    public function restaurant()
    {
        return $this->belongsTo(Restaurant::class);
    }
}
