<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('restaurants')) {
            return;
        }

        Schema::table('restaurants', function (Blueprint $table) {
            if (!Schema::hasColumn('restaurants', 'menu_template')) {
                $table->string('menu_template')->default('modern');
            }

            if (!Schema::hasColumn('restaurants', 'menu_primary_color')) {
                $table->string('menu_primary_color', 20)->default('#14B8A6');
            }

            if (!Schema::hasColumn('restaurants', 'menu_accent_color')) {
                $table->string('menu_accent_color', 20)->default('#F97316');
            }

            if (!Schema::hasColumn('restaurants', 'menu_style')) {
                $table->string('menu_style', 20)->default('light');
            }

            if (!Schema::hasColumn('restaurants', 'instagram')) {
                $table->string('instagram')->nullable();
            }

            if (!Schema::hasColumn('restaurants', 'facebook')) {
                $table->string('facebook')->nullable();
            }

            if (!Schema::hasColumn('restaurants', 'tiktok')) {
                $table->string('tiktok')->nullable();
            }

            if (!Schema::hasColumn('restaurants', 'website')) {
                $table->string('website')->nullable();
            }

            if (!Schema::hasColumn('restaurants', 'google_maps_link')) {
                $table->string('google_maps_link', 2048)->nullable();
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('restaurants')) {
            return;
        }

        Schema::table('restaurants', function (Blueprint $table) {
            foreach ([
                'google_maps_link',
                'website',
                'tiktok',
                'facebook',
                'instagram',
                'menu_style',
                'menu_accent_color',
                'menu_primary_color',
                'menu_template',
            ] as $column) {
                if (Schema::hasColumn('restaurants', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
