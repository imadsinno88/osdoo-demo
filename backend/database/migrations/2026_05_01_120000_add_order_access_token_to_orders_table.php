<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->string('order_access_token', 64)
                ->nullable()
                ->unique()
                ->after('order_number');
        });

        DB::table('orders')
            ->select('id')
            ->whereNull('order_access_token')
            ->chunkById(100, function ($orders) {
                foreach ($orders as $order) {
                    DB::table('orders')
                        ->where('id', $order->id)
                        ->update([
                            'order_access_token' => bin2hex(random_bytes(32)),
                        ]);
                }
            }, 'id');
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropUnique('orders_order_access_token_unique');
            $table->dropColumn('order_access_token');
        });
    }
};
