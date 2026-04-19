<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('platform_settings', function (Blueprint $table) {
            if (!Schema::hasColumn('platform_settings', 'homepage_variant')) {
                $table->string('homepage_variant', 1)->default('A')->after('linkedin_url');
            }

            if (!Schema::hasColumn('platform_settings', 'hero_title')) {
                $table->string('hero_title')->nullable()->after('homepage_variant');
            }

            if (!Schema::hasColumn('platform_settings', 'hero_subtitle')) {
                $table->text('hero_subtitle')->nullable()->after('hero_title');
            }

            if (!Schema::hasColumn('platform_settings', 'hero_cta_text')) {
                $table->string('hero_cta_text')->nullable()->after('hero_subtitle');
            }

            if (!Schema::hasColumn('platform_settings', 'hero_cta_secondary')) {
                $table->string('hero_cta_secondary')->nullable()->after('hero_cta_text');
            }

            if (!Schema::hasColumn('platform_settings', 'show_features_section')) {
                $table->boolean('show_features_section')->default(true)->after('hero_cta_secondary');
            }

            if (!Schema::hasColumn('platform_settings', 'show_restaurants_section')) {
                $table->boolean('show_restaurants_section')->default(true)->after('show_features_section');
            }

            if (!Schema::hasColumn('platform_settings', 'show_pricing_section')) {
                $table->boolean('show_pricing_section')->default(true)->after('show_restaurants_section');
            }

            if (!Schema::hasColumn('platform_settings', 'primary_color')) {
                $table->string('primary_color', 20)->default('#14B8A6')->after('show_pricing_section');
            }

            if (!Schema::hasColumn('platform_settings', 'secondary_color')) {
                $table->string('secondary_color', 20)->default('#0F172A')->after('primary_color');
            }

            if (!Schema::hasColumn('platform_settings', 'show_social_links')) {
                $table->boolean('show_social_links')->default(true)->after('secondary_color');
            }

            if (!Schema::hasColumn('platform_settings', 'footer_text')) {
                $table->string('footer_text')->nullable()->after('show_social_links');
            }
        });
    }

    public function down(): void
    {
        Schema::table('platform_settings', function (Blueprint $table) {
            foreach ([
                'footer_text',
                'show_social_links',
                'secondary_color',
                'primary_color',
                'show_pricing_section',
                'show_restaurants_section',
                'show_features_section',
                'hero_cta_secondary',
                'hero_cta_text',
                'hero_subtitle',
                'hero_title',
                'homepage_variant',
            ] as $column) {
                if (Schema::hasColumn('platform_settings', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
