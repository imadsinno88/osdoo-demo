<?php

namespace App\Events;

use App\Models\Order;
use App\Support\ResolvesCurrency;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class NewOrderCreated implements ShouldBroadcast
{
    use Dispatchable, InteractsWithSockets, SerializesModels, ResolvesCurrency;

    public $order;

    public function __construct(Order $order)
    {
        $this->order = $order->loadMissing(['items.options', 'restaurant']);
    }

    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('restaurant.' . $this->order->restaurant_id),
        ];
    }

    public function broadcastAs(): string
    {
        return 'order.created';
    }

    public function broadcastWith(): array
    {
        return [
            'order' => [
                'id' => $this->order->id,
                'restaurant_id' => $this->order->restaurant_id,
                'order_number' => $this->order->order_number,
                'status' => $this->order->status,
                'total' => (float) ($this->order->total ?? 0),
                'currency' => $this->resolveOrderCurrencyCode($this->order),
                'customer_name' => $this->order->customer_name,
                'created_at' => $this->order->created_at,
            ],
        ];
    }
}
