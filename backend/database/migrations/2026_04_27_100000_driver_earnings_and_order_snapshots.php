<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('settings')) {
            if (! Schema::hasColumn('settings', 'driver_earning_mode')) {
                Schema::table('settings', function (Blueprint $table) {
                    $table->string('driver_earning_mode', 20)->default('fixed');
                });
            }
            if (! Schema::hasColumn('settings', 'driver_fixed_earning')) {
                Schema::table('settings', function (Blueprint $table) {
                    $table->decimal('driver_fixed_earning', 10, 2)->default(0);
                });
            }
            if (! Schema::hasColumn('settings', 'driver_earning_percentage')) {
                Schema::table('settings', function (Blueprint $table) {
                    $table->decimal('driver_earning_percentage', 8, 2)->default(0);
                });
            }
        }

        if (Schema::hasTable('orders')) {
            if (! Schema::hasColumn('orders', 'driver_earning_amount')) {
                Schema::table('orders', function (Blueprint $table) {
                    $table->decimal('driver_earning_amount', 10, 2)->nullable();
                });
            }
            if (! Schema::hasColumn('orders', 'driver_earning_mode_used')) {
                Schema::table('orders', function (Blueprint $table) {
                    $table->string('driver_earning_mode_used', 20)->nullable();
                });
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('orders')) {
            if (Schema::hasColumn('orders', 'driver_earning_mode_used')) {
                Schema::table('orders', function (Blueprint $table) {
                    $table->dropColumn('driver_earning_mode_used');
                });
            }
            if (Schema::hasColumn('orders', 'driver_earning_amount')) {
                Schema::table('orders', function (Blueprint $table) {
                    $table->dropColumn('driver_earning_amount');
                });
            }
        }

        if (Schema::hasTable('settings')) {
            foreach (['driver_earning_percentage', 'driver_fixed_earning', 'driver_earning_mode'] as $col) {
                if (Schema::hasColumn('settings', $col)) {
                    Schema::table('settings', function (Blueprint $table) use ($col) {
                        $table->dropColumn($col);
                    });
                }
            }
        }
    }
};
