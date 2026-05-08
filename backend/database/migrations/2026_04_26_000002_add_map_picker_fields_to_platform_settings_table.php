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
            if (!Schema::hasColumn('platform_settings', 'enable_map_picker')) {
                $table->boolean('enable_map_picker')->default(false)->after('platform_flat_delivery_fee');
            }
            if (!Schema::hasColumn('platform_settings', 'google_maps_api_key')) {
                $table->string('google_maps_api_key', 2048)->nullable()->after('enable_map_picker');
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('platform_settings')) {
            return;
        }

        Schema::table('platform_settings', function (Blueprint $table) {
            if (Schema::hasColumn('platform_settings', 'google_maps_api_key')) {
                $table->dropColumn('google_maps_api_key');
            }
            if (Schema::hasColumn('platform_settings', 'enable_map_picker')) {
                $table->dropColumn('enable_map_picker');
            }
        });
    }
};
