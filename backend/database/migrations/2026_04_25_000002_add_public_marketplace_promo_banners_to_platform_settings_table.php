<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('platform_settings', function (Blueprint $table) {
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_promo_banners')) {
                $table->json('public_marketplace_promo_banners')->nullable()->after('public_marketplace_hero_promo_image');
            }
        });
    }

    public function down(): void
    {
        Schema::table('platform_settings', function (Blueprint $table) {
            if (Schema::hasColumn('platform_settings', 'public_marketplace_promo_banners')) {
                $table->dropColumn('public_marketplace_promo_banners');
            }
        });
    }
};

