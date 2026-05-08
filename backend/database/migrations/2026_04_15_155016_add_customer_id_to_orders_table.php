<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;
use App\Models\Customer;
use App\Models\Order;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('orders')) {
            return;
        }

        Schema::table('orders', function (Blueprint $table) {
            if (!Schema::hasColumn('orders', 'customer_id')) {
                $table->unsignedBigInteger('customer_id')->nullable()->after('restaurant_id');
                $table->index('customer_id');
            }
        });

        if (
            Schema::hasTable('customers') &&
            Schema::hasColumn('orders', 'customer_id')
        ) {
            $orders = Order::query()
                ->whereNull('customer_id')
                ->orderBy('id')
                ->get();

            foreach ($orders as $order) {
                $phone = trim((string) ($order->customer_phone ?? ''));
                $name = trim((string) ($order->customer_name ?? ''));
                $address = trim((string) ($order->customer_address ?? ''));

                if (!$order->restaurant_id) {
                    continue;
                }

                $customer = null;

                if ($phone !== '') {
                    $customer = Customer::query()
                        ->where('restaurant_id', $order->restaurant_id)
                        ->where('phone', $phone)
                        ->first();
                }

                if (!$customer) {
                    $customer = Customer::create([
                        'restaurant_id' => $order->restaurant_id,
                        'name' => $name !== '' ? $name : null,
                        'phone' => $phone !== '' ? $phone : null,
                        'address' => $address !== '' ? $address : null,
                        'orders_count' => 0,
                        'total_spent' => 0,
                        'last_order_at' => $order->created_at ?? now(),
                    ]);
                } else {
                    $updates = [];

                    if (($customer->name === null || $customer->name === '') && $name !== '') {
                        $updates['name'] = $name;
                    }

                    if (($customer->address === null || $customer->address === '') && $address !== '') {
                        $updates['address'] = $address;
                    }

                    if (!empty($updates)) {
                        $customer->update($updates);
                    }
                }

                $order->update([
                    'customer_id' => $customer->id,
                ]);
            }

            $customers = Customer::query()->get();

            foreach ($customers as $customer) {
                $ordersQuery = Order::query()->where('customer_id', $customer->id);

                $customer->update([
                    'orders_count' => $ordersQuery->count(),
                    'total_spent' => (float) $ordersQuery->sum('total'),
                    'last_order_at' => $ordersQuery->max('created_at'),
                ]);
            }
        }

        Schema::table('orders', function (Blueprint $table) {
            try {
                $table->foreign('customer_id')
                    ->references('id')
                    ->on('customers')
                    ->nullOnDelete();
            } catch (\Throwable $e) {
                // ignore if already exists
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('orders')) {
            return;
        }

        Schema::table('orders', function (Blueprint $table) {
            try {
                $table->dropForeign(['customer_id']);
            } catch (\Throwable $e) {
            }

            try {
                $table->dropIndex(['customer_id']);
            } catch (\Throwable $e) {
            }

            if (Schema::hasColumn('orders', 'customer_id')) {
                $table->dropColumn('customer_id');
            }
        });
    }
};