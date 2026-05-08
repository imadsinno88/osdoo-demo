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
            if (! Schema::hasColumn('restaurants', 'store_lat')) {
                $table->decimal('store_lat', 10, 7)->nullable();
            }
            if (! Schema::hasColumn('restaurants', 'store_lng')) {
                $table->decimal('store_lng', 10, 7)->nullable();
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('restaurants')) {
            return;
        }

        Schema::table('restaurants', function (Blueprint $table) {
            if (Schema::hasColumn('restaurants', 'store_lng')) {
                $table->dropColumn('store_lng');
            }
            if (Schema::hasColumn('restaurants', 'store_lat')) {
                $table->dropColumn('store_lat');
            }
        });
    }
};
