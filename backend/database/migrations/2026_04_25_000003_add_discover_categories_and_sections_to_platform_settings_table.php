<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('platform_settings', function (Blueprint $table) {
            if (!Schema::hasColumn('platform_settings', 'discover_categories')) {
                $table->json('discover_categories')->nullable()->after('public_marketplace_promo_banners');
            }

            if (!Schema::hasColumn('platform_settings', 'discover_sections')) {
                $table->json('discover_sections')->nullable()->after('discover_categories');
            }
        });
    }

    public function down(): void
    {
        Schema::table('platform_settings', function (Blueprint $table) {
            if (Schema::hasColumn('platform_settings', 'discover_sections')) {
                $table->dropColumn('discover_sections');
            }

            if (Schema::hasColumn('platform_settings', 'discover_categories')) {
                $table->dropColumn('discover_categories');
            }
        });
    }
};

