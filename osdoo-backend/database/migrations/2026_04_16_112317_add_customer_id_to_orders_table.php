<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use App\Models\Customer;
use App\Models\Order;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (!Schema::hasColumn('orders', 'customer_id')) {
                $table->foreignId('customer_id')
                    ->nullable()
                    ->after('restaurant_id')
                    ->constrained('customers')
                    ->nullOnDelete();
            }
        });

        if (
            Schema::hasTable('orders') &&
            Schema::hasTable('customers') &&
            Schema::hasColumn('orders', 'customer_id')
        ) {
            Order::query()
                ->whereNull('customer_id')
                ->orderBy('id')
                ->chunkById(100, function ($orders) {
                    foreach ($orders as $order) {
                        if (!$order->restaurant_id) {
                            continue;
                        }

                        $phone = trim((string) ($order->customer_phone ?? ''));

                        if ($phone === '') {
                            continue;
                        }

                        $customer = Customer::query()
                            ->where('restaurant_id', $order->restaurant_id)
                            ->where('phone', $phone)
                            ->first();

                        if (!$customer) {
                            $customer = Customer::create([
                                'restaurant_id' => $order->restaurant_id,
                                'name' => $order->customer_name,
                                'phone' => $phone,
                                'email' => null,
                                'address' => $order->customer_address,
                                'notes' => null,
                                'tags' => null,
                                'total_orders' => 0,
                                'total_spent' => 0,
                                'last_order_at' => $order->created_at,
                                'is_guest' => true,
                                'accepts_marketing' => false,
                                'whatsapp_opt_in' => false,
                            ]);
                        }

                        $order->customer_id = $customer->id;
                        $order->save();
                    }
                });

            Customer::query()->each(function ($customer) {
                $orders = Order::query()
                    ->where('customer_id', $customer->id)
                    ->get();

                $customer->update([
                    'total_orders' => $orders->count(),
                    'total_spent' => round((float) $orders->sum('total'), 2),
                    'last_order_at' => optional($orders->sortByDesc('created_at')->first())->created_at,
                ]);
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (Schema::hasColumn('orders', 'customer_id')) {
                $table->dropConstrainedForeignId('customer_id');
            }
        });
    }
};