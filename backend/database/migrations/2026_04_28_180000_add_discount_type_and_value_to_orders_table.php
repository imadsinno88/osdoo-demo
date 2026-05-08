<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (!Schema::hasColumn('orders', 'discount_type')) {
                $table->string('discount_type', 20)
                    ->default('fixed')
                    ->after('promo_code');
            }

            if (!Schema::hasColumn('orders', 'discount_value')) {
                $table->decimal('discount_value', 12, 2)
                    ->default(0)
                    ->after('discount_type');
            }
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (Schema::hasColumn('orders', 'discount_value')) {
                $table->dropColumn('discount_value');
            }
            if (Schema::hasColumn('orders', 'discount_type')) {
                $table->dropColumn('discount_type');
            }
        });
    }
};
