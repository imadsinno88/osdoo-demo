<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('orders', 'assigned_driver_name')) {
            Schema::table('orders', function (Blueprint $table) {
                $table->string('assigned_driver_name', 120)->nullable();
            });
        }
        if (! Schema::hasColumn('orders', 'assigned_driver_phone')) {
            Schema::table('orders', function (Blueprint $table) {
                $table->string('assigned_driver_phone', 40)->nullable();
            });
        }

        if (Schema::getConnection()->getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE `orders` MODIFY `status` ENUM(
                'pending',
                'confirmed',
                'preparing',
                'ready',
                'ready_for_delivery',
                'out_for_delivery',
                'delivered',
                'completed',
                'cancelled'
            ) NOT NULL DEFAULT 'pending'");
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('orders', 'assigned_driver_name')) {
            Schema::table('orders', function (Blueprint $table) {
                $table->dropColumn('assigned_driver_name');
            });
        }
        if (Schema::hasColumn('orders', 'assigned_driver_phone')) {
            Schema::table('orders', function (Blueprint $table) {
                $table->dropColumn('assigned_driver_phone');
            });
        }
    }
};
