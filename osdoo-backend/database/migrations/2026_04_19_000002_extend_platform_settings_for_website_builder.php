<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('platform_settings', function (Blueprint $table) {
            if (!Schema::hasColumn('platform_settings', 'brand_display_mode')) {
                $table->string('brand_display_mode', 32)->default('logo_and_text')->after('platform_favicon');
            }

            if (!Schema::hasColumn('platform_settings', 'header_logo_position')) {
                $table->string('header_logo_position', 32)->default('left')->after('brand_display_mode');
            }

            if (!Schema::hasColumn('platform_settings', 'footer_logo_position')) {
                $table->string('footer_logo_position', 32)->default('left')->after('header_logo_position');
            }

            if (!Schema::hasColumn('platform_settings', 'show_footer')) {
                $table->boolean('show_footer')->default(true)->after('footer_text');
            }

            if (!Schema::hasColumn('platform_settings', 'show_footer_links')) {
                $table->boolean('show_footer_links')->default(true)->after('show_footer');
            }

            if (!Schema::hasColumn('platform_settings', 'tiktok_url')) {
                $table->string('tiktok_url', 2048)->nullable()->after('linkedin_url');
            }

            if (!Schema::hasColumn('platform_settings', 'website_url')) {
                $table->string('website_url', 2048)->nullable()->after('tiktok_url');
            }

            if (!Schema::hasColumn('platform_settings', 'homepage_sections')) {
                $table->json('homepage_sections')->nullable()->after('show_footer_links');
            }

            if (!Schema::hasColumn('platform_settings', 'pages_config')) {
                $table->json('pages_config')->nullable()->after('homepage_sections');
            }
        });
    }

    public function down(): void
    {
        Schema::table('platform_settings', function (Blueprint $table) {
            foreach ([
                'pages_config',
                'homepage_sections',
                'website_url',
                'tiktok_url',
                'show_footer_links',
                'show_footer',
                'footer_logo_position',
                'header_logo_position',
                'brand_display_mode',
            ] as $column) {
                if (Schema::hasColumn('platform_settings', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
