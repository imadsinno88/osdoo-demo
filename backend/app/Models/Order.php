<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Schema;

class Order extends Model
{
    protected static function booted(): void
    {
        static::saving(function (Order $order): void {
            if ($order->customer_id === null || $order->restaurant_id === null) {
                return;
            }

            $belongsToRestaurant = Customer::query()
                ->whereKey($order->customer_id)
                ->where('restaurant_id', $order->restaurant_id)
                ->exists();

            if (! $belongsToRestaurant) {
                $order->customer_id = null;
            }
        });
    }

    protected $fillable = [
        'restaurant_id',
        'user_id',
        'customer_id',
        'order_number',
        'order_access_token',
        'customer_name',
        'customer_phone',
        'customer_email',
        'delivery_address_id',
        'delivery_address_line',
        'delivery_city',
        'delivery_lat',
        'delivery_lng',
        'delivery_building',
        'delivery_floor',
        'delivery_note',
        'customer_address',
        'delivery_type',
        'payment_method',
        'payment_status',
        'subtotal',
        'delivery_fee',
        'vat_enabled',
        'vat_label',
        'vat_percentage',
        'vat_amount',
        'subtotal_before_vat',
        'total_before_vat',
        'vat_included_in_prices',
        'total',
        'status',
        'notes',
        'table_number',
        'source',
        'served_by_user_id',
        'cash_received',
        'cash_change',
        'promo_code',
        'discount_type',
        'discount_value',
        'discount_amount',
        'assigned_driver_name',
        'assigned_driver_phone',
        'assigned_driver_user_id',
        'driver_earning_amount',
        'driver_earning_mode_used',
        'delivered_at',
        'driver_assignment_status',
        'driver_assignment_expires_at',
        'reassign_excluded_driver_user_id',
    ];

    protected $casts = [
        'subtotal' => 'decimal:2',
        'delivery_fee' => 'decimal:2',
        'vat_enabled' => 'boolean',
        'vat_percentage' => 'decimal:4',
        'vat_amount' => 'decimal:2',
        'subtotal_before_vat' => 'decimal:2',
        'total_before_vat' => 'decimal:2',
        'vat_included_in_prices' => 'boolean',
        'total' => 'decimal:2',
        'cash_received' => 'decimal:2',
        'cash_change' => 'decimal:2',
        'discount_value' => 'decimal:2',
        'discount_amount' => 'decimal:2',
        'delivery_lat' => 'decimal:7',
        'delivery_lng' => 'decimal:7',
        'driver_earning_amount' => 'decimal:2',
        'delivered_at' => 'datetime',
        'driver_assignment_expires_at' => 'datetime',
    ];

    /**
     * When status is delivered, set delivered_at once (never overwrites an existing value).
     */
    public function markDeliveredTimestampIfNeeded(): void
    {
        if (! Schema::hasTable('orders') || ! Schema::hasColumn('orders', 'delivered_at')) {
            return;
        }
        if (strtolower((string) $this->status) !== 'delivered') {
            return;
        }
        if ($this->delivered_at !== null) {
            return;
        }
        $this->delivered_at = now();
    }

    /**
     * Map a saved Address into order column attributes (snapshot).
     * Returns [] when $address is null — safe to merge into Order::create().
     */
    public static function deliverySnapshotFromAddress(?Address $address): array
    {
        if (!$address) {
            return [];
        }

        return [
            'delivery_address_id' => $address->id,
            'delivery_address_line' => $address->address_line,
            'delivery_city' => $address->city,
            'delivery_lat' => $address->lat,
            'delivery_lng' => $address->lng,
            'delivery_building' => $address->building,
            'delivery_floor' => $address->floor,
            'delivery_note' => $address->note,
        ];
    }

    public function restaurant()
    {
        return $this->belongsTo(Restaurant::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function deliveryAddress(): BelongsTo
    {
        return $this->belongsTo(Address::class, 'delivery_address_id');
    }

    public function customer()
    {
        return $this->belongsTo(Customer::class);
    }

    public function assignedDriverUser()
    {
        return $this->belongsTo(User::class, 'assigned_driver_user_id');
    }

    public function items()
    {
        return $this->hasMany(OrderItem::class);
    }

    public function paymentTransactions()
    {
        return $this->hasMany(PaymentTransaction::class);
    }
}
