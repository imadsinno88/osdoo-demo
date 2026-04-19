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
    ];

    protected $casts = [
        'delivery_fee' => 'decimal:2',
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
    ];

    public function restaurant()
    {
        return $this->belongsTo(Restaurant::class);
    }
}