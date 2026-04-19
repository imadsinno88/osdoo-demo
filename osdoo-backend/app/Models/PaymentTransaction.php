<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PaymentTransaction extends Model
{
    protected $fillable = [
        'restaurant_id',
        'order_id',
        'payment_method',
        'provider',
        'status',
        'amount',
        'currency',
        'reference',
        'payment_link',
        'proof_image',
        'proof_note',
        'verified_at',
        'meta',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'verified_at' => 'datetime',
        'meta' => 'array',
    ];

    public function restaurant()
    {
        return $this->belongsTo(Restaurant::class);
    }

    public function order()
    {
        return $this->belongsTo(Order::class);
    }
}