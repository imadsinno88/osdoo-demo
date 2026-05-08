<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('users')) {
            if (! Schema::hasColumn('users', 'is_active')) {
                Schema::table('users', function (Blueprint $table) {
                    $table->boolean('is_active')->default(true);
                });
            }
            if (! Schema::hasColumn('users', 'is_available')) {
                Schema::table('users', function (Blueprint $table) {
                    $table->boolean('is_available')->default(true);
                });
            }
        }

        if (Schema::hasTable('orders') && ! Schema::hasColumn('orders', 'assigned_driver_user_id')) {
            Schema::table('orders', function (Blueprint $table) {
                $table->unsignedBigInteger('assigned_driver_user_id')->nullable()->after('assigned_driver_phone');
            });
        }

        if (
            Schema::hasTable('orders')
            && Schema::hasColumn('orders', 'assigned_driver_user_id')
            && Schema::getConnection()->getDriverName() === 'mysql'
        ) {
            Schema::table('orders', function (Blueprint $table) {
                $table->foreign('assigned_driver_user_id')
                    ->references('id')
                    ->on('users')
                    ->nullOnDelete();
            });
        }

        if (Schema::hasTable('settings')) {
            if (! Schema::hasColumn('settings', 'auto_assign_delivery_orders')) {
                Schema::table('settings', function (Blueprint $table) {
                    $table->boolean('auto_assign_delivery_orders')->default(false);
                });
            }
            if (! Schema::hasColumn('settings', 'manual_assign_delivery_orders')) {
                Schema::table('settings', function (Blueprint $table) {
                    $table->boolean('manual_assign_delivery_orders')->default(true);
                });
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('settings')) {
            if (Schema::hasColumn('settings', 'manual_assign_delivery_orders')) {
                Schema::table('settings', function (Blueprint $table) {
                    $table->dropColumn('manual_assign_delivery_orders');
                });
            }
            if (Schema::hasColumn('settings', 'auto_assign_delivery_orders')) {
                Schema::table('settings', function (Blueprint $table) {
                    $table->dropColumn('auto_assign_delivery_orders');
                });
            }
        }

        if (Schema::hasTable('orders') && Schema::hasColumn('orders', 'assigned_driver_user_id')) {
            if (Schema::getConnection()->getDriverName() === 'mysql') {
                try {
                    Schema::table('orders', function (Blueprint $table) {
                        $table->dropForeign(['assigned_driver_user_id']);
                    });
                } catch (\Throwable) {
                }
            }
            Schema::table('orders', function (Blueprint $table) {
                $table->dropColumn('assigned_driver_user_id');
            });
        }

        if (Schema::hasTable('users')) {
            if (Schema::hasColumn('users', 'is_available')) {
                Schema::table('users', function (Blueprint $table) {
                    $table->dropColumn('is_available');
                });
            }
            if (Schema::hasColumn('users', 'is_active')) {
                Schema::table('users', function (Blueprint $table) {
                    $table->dropColumn('is_active');
                });
            }
        }
    }
};
