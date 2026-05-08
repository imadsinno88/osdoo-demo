<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('restaurants')) {
            return;
        }

        Schema::table('restaurants', function (Blueprint $table) {
            if (! Schema::hasColumn('restaurants', 'store_type')) {
                $table->string('store_type', 64)->nullable()->after('business_mode');
            }
            if (! Schema::hasColumn('restaurants', 'store_type_custom')) {
                $table->string('store_type_custom', 200)->nullable()->after('store_type');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('restaurants')) {
            return;
        }

        Schema::table('restaurants', function (Blueprint $table) {
            if (Schema::hasColumn('restaurants', 'store_type_custom')) {
                $table->dropColumn('store_type_custom');
            }
            if (Schema::hasColumn('restaurants', 'store_type')) {
                $table->dropColumn('store_type');
            }
        });
    }
};
