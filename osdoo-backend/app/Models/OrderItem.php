<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OrderItem extends Model
{
    protected $fillable = [
        'order_id',
        'item_name',
        'quantity',
        'price',
        'unit_price',
        'total_price',
    ];

    protected $casts = [
        'price' => 'decimal:2',
        'unit_price' => 'decimal:2',
        'total_price' => 'decimal:2',
    ];

    protected $appends = ['subtotal'];

    public function order()
    {
        return $this->belongsTo(Order::class);
    }

    public function options()
    {
        return $this->hasMany(OrderItemOption::class, 'order_item_id');
    }

    public function getSubtotalAttribute()
    {
        if ($this->total_price !== null) {
            return (float) $this->total_price;
        }

        if ($this->price !== null) {
            return (float) $this->price * (int) ($this->quantity ?? 1);
        }

        return (float) ($this->unit_price ?? 0) * (int) ($this->quantity ?? 1);
    }
}