<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('orders')) {
            return;
        }

        if (! Schema::hasColumn('orders', 'driver_assignment_status')) {
            Schema::table('orders', function (Blueprint $table) {
                $table->string('driver_assignment_status', 32)->nullable();
            });
        }

        if (! Schema::hasColumn('orders', 'driver_assignment_expires_at')) {
            Schema::table('orders', function (Blueprint $table) {
                $table->dateTime('driver_assignment_expires_at')->nullable();
            });
        }

        if (! Schema::hasColumn('orders', 'reassign_excluded_driver_user_id')) {
            Schema::table('orders', function (Blueprint $table) {
                $table->unsignedBigInteger('reassign_excluded_driver_user_id')->nullable();
            });
        }

        // Historical: already had a linked driver — treat as accepted (no pending UI on old rows).
        if (Schema::hasColumn('orders', 'driver_assignment_status')) {
            DB::table('orders')
                ->whereNotNull('assigned_driver_user_id')
                ->whereNull('driver_assignment_status')
                ->update(['driver_assignment_status' => 'accepted']);
        }
    }

    public function down(): void
    {
        if (! Schema::hasTable('orders')) {
            return;
        }

        if (Schema::hasColumn('orders', 'reassign_excluded_driver_user_id')) {
            Schema::table('orders', function (Blueprint $table) {
                $table->dropColumn('reassign_excluded_driver_user_id');
            });
        }
        if (Schema::hasColumn('orders', 'driver_assignment_expires_at')) {
            Schema::table('orders', function (Blueprint $table) {
                $table->dropColumn('driver_assignment_expires_at');
            });
        }
        if (Schema::hasColumn('orders', 'driver_assignment_status')) {
            Schema::table('orders', function (Blueprint $table) {
                $table->dropColumn('driver_assignment_status');
            });
        }
    }
};
