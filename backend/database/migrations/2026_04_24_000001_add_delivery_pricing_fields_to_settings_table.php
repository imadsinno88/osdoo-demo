<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('settings')) {
            return;
        }

        Schema::table('settings', function (Blueprint $table) {
            if (!Schema::hasColumn('settings', 'delivery_price_per_km')) {
                $table->decimal('delivery_price_per_km', 10, 4)->nullable()->after('delivery_fee');
            }
            if (!Schema::hasColumn('settings', 'minimum_delivery_fee')) {
                $table->decimal('minimum_delivery_fee', 10, 2)->nullable()->after('delivery_price_per_km');
            }
            if (!Schema::hasColumn('settings', 'max_delivery_distance_km')) {
                $table->decimal('max_delivery_distance_km', 10, 2)->nullable()->after('minimum_delivery_fee');
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('settings')) {
            return;
        }

        Schema::table('settings', function (Blueprint $table) {
            foreach (['max_delivery_distance_km', 'minimum_delivery_fee', 'delivery_price_per_km'] as $col) {
                if (Schema::hasColumn('settings', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
