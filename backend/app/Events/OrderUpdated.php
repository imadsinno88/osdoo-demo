<?php

namespace App\Events;

use App\Models\Order;
use App\Support\ResolvesCurrency;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Schema;

class OrderUpdated implements ShouldBroadcast
{
    use SerializesModels, ResolvesCurrency;

    public $order;

    public function __construct(Order $order)
    {
        $this->order = $order->fresh();
    }

    public function broadcastOn(): PrivateChannel
    {
        return new PrivateChannel('restaurant.' . $this->order->restaurant_id);
    }

    public function broadcastAs(): string
    {
        return 'order.updated';
    }

    public function broadcastWith(): array
    {
        $payload = [
            'id' => $this->order->id,
            'order_number' => $this->order->order_number,
            'status' => $this->order->status,
            'payment_status' => $this->order->payment_status,
            'total' => (float) ($this->order->total ?? 0),
            'currency' => $this->resolveOrderCurrencyCode($this->order),
            'updated_at' => optional($this->order->updated_at)?->toISOString(),
        ];

        if (Schema::hasColumn('orders', 'driver_assignment_status')) {
            $payload['driver_assignment_status'] = $this->order->driver_assignment_status;
        }

        if (Schema::hasColumn('orders', 'assigned_driver_user_id')) {
            $payload['assigned_driver_user_id'] = $this->order->assigned_driver_user_id
                ? (int) $this->order->assigned_driver_user_id
                : null;
        }
        if (Schema::hasColumn('orders', 'assigned_driver_name')) {
            $payload['assigned_driver_name'] = $this->order->assigned_driver_name;
        }
        if (Schema::hasColumn('orders', 'assigned_driver_phone')) {
            $payload['assigned_driver_phone'] = $this->order->assigned_driver_phone;
        }

        return $payload;
    }
}
