<?php

namespace App\Events;

use App\Models\Order;
use Illuminate\Broadcasting\Channel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Queue\SerializesModels;

class PublicOrderTrackingUpdated implements ShouldBroadcast
{
    use SerializesModels;

    public $order;

    public function __construct(Order $order)
    {
        $this->order = $order->fresh();
    }

    public function broadcastOn(): Channel
    {
        return new Channel('order-tracking.' . $this->order->order_number);
    }

    public function broadcastAs(): string
    {
        return 'order.tracking.updated';
    }

    public function broadcastWith(): array
    {
        return [
            'order_number' => $this->order->order_number,
            'status' => $this->order->status,
            'payment_status' => $this->order->payment_status,
            'total' => (float) ($this->order->total ?? 0),
            'updated_at' => optional($this->order->updated_at)?->toISOString(),
        ];
    }
}
