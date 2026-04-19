<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PaymentMethod extends Model
{
    protected $fillable = [
        'restaurant_id',
        'name',
        'type',
        'is_active',
        'phone',
        'account_name',
        'account_number',
        'instructions',
        'payment_link',
        'config',
        'sort_order',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'config' => 'array',
    ];
}