<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Customer extends Model
{
    use HasFactory;

    protected $fillable = [
        'restaurant_id',
        'name',
        'phone',
        'email',
        'address',
        'notes',
        'tags',
        'total_orders',
        'total_spent',
        'last_order_at',
        'is_guest',
        'accepts_marketing',
        'whatsapp_opt_in',
    ];

    protected $casts = [
        'tags' => 'array',
        'last_order_at' => 'datetime',
        'is_guest' => 'boolean',
        'accepts_marketing' => 'boolean',
        'whatsapp_opt_in' => 'boolean',
        'total_orders' => 'integer',
        'total_spent' => 'decimal:2',
    ];

    public function restaurant()
    {
        return $this->belongsTo(Restaurant::class);
    }

    public function orders()
    {
        return $this->hasMany(Order::class);
    }
}