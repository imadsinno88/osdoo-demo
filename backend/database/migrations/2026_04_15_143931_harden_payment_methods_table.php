<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('payment_methods')) {
            return;
        }

        Schema::table('payment_methods', function (Blueprint $table) {
            if (!Schema::hasColumn('payment_methods', 'restaurant_id')) {
                return;
            }

            try {
                $table->foreign('restaurant_id')
                    ->references('id')
                    ->on('restaurants')
                    ->cascadeOnDelete();
            } catch (\Throwable $e) {
                // ignore if foreign key already exists
            }
        });

        DB::table('payment_methods')
            ->whereNull('sort_order')
            ->update(['sort_order' => 0]);
    }

    public function down(): void
    {
        if (!Schema::hasTable('payment_methods')) {
            return;
        }

        Schema::table('payment_methods', function (Blueprint $table) {
            try {
                $table->dropForeign(['restaurant_id']);
            } catch (\Throwable $e) {
                // ignore if foreign key does not exist
            }
        });
    }
};