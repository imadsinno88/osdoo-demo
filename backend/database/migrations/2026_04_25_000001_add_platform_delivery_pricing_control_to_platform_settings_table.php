<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('platform_settings')) {
            return;
        }

        Schema::table('platform_settings', function (Blueprint $table) {
            if (!Schema::hasColumn('platform_settings', 'platform_delivery_pricing_mode')) {
                $table->string('platform_delivery_pricing_mode', 32)->default('both');
            }
            if (!Schema::hasColumn('platform_settings', 'platform_delivery_price_per_km')) {
                $table->decimal('platform_delivery_price_per_km', 10, 4)->nullable();
            }
            if (!Schema::hasColumn('platform_settings', 'platform_minimum_delivery_fee')) {
                $table->decimal('platform_minimum_delivery_fee', 10, 2)->nullable();
            }
            if (!Schema::hasColumn('platform_settings', 'platform_max_delivery_distance_km')) {
                $table->decimal('platform_max_delivery_distance_km', 10, 2)->nullable();
            }
            if (!Schema::hasColumn('platform_settings', 'platform_flat_delivery_fee')) {
                $table->decimal('platform_flat_delivery_fee', 10, 2)->nullable();
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('platform_settings')) {
            return;
        }

        Schema::table('platform_settings', function (Blueprint $table) {
            foreach ([
                'platform_flat_delivery_fee',
                'platform_max_delivery_distance_km',
                'platform_minimum_delivery_fee',
                'platform_delivery_price_per_km',
                'platform_delivery_pricing_mode',
            ] as $col) {
                if (Schema::hasColumn('platform_settings', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
