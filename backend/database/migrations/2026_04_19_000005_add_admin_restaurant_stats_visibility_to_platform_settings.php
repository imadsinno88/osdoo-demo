<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('platform_settings', function (Blueprint $table) {
            if (!Schema::hasColumn('platform_settings', 'show_admin_restaurants_total')) {
                $table->boolean('show_admin_restaurants_total')->default(true)->after('pages_config');
            }

            if (!Schema::hasColumn('platform_settings', 'show_admin_restaurants_active')) {
                $table->boolean('show_admin_restaurants_active')->default(true)->after('show_admin_restaurants_total');
            }

            if (!Schema::hasColumn('platform_settings', 'show_admin_restaurants_disabled')) {
                $table->boolean('show_admin_restaurants_disabled')->default(true)->after('show_admin_restaurants_active');
            }

            if (!Schema::hasColumn('platform_settings', 'show_admin_restaurants_verified')) {
                $table->boolean('show_admin_restaurants_verified')->default(true)->after('show_admin_restaurants_disabled');
            }
        });
    }

    public function down(): void
    {
        Schema::table('platform_settings', function (Blueprint $table) {
            foreach ([
                'show_admin_restaurants_verified',
                'show_admin_restaurants_disabled',
                'show_admin_restaurants_active',
                'show_admin_restaurants_total',
            ] as $column) {
                if (Schema::hasColumn('platform_settings', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
