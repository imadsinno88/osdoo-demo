<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Add Public Marketplace ("Discover page") control fields to platform_settings.
     *
     * Every field is additive and nullable / has a safe default so the existing
     * public marketplace page keeps rendering exactly as before when none of
     * these settings have been configured yet.
     */
    public function up(): void
    {
        Schema::table('platform_settings', function (Blueprint $table) {
            // Hero section ---------------------------------------------------
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_enabled')) {
                $table->boolean('public_marketplace_enabled')->default(true);
            }
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_heading')) {
                $table->string('public_marketplace_heading', 255)->nullable();
            }
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_subheading')) {
                $table->string('public_marketplace_subheading', 500)->nullable();
            }
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_search_placeholder')) {
                $table->string('public_marketplace_search_placeholder', 255)->nullable();
            }
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_show_location_label')) {
                $table->boolean('public_marketplace_show_location_label')->default(true);
            }

            // Categories -----------------------------------------------------
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_show_categories')) {
                $table->boolean('public_marketplace_show_categories')->default(true);
            }
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_category_order')) {
                // JSON array of category ids in desired display order.
                $table->json('public_marketplace_category_order')->nullable();
            }

            // Promo hero banner ---------------------------------------------
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_show_hero_promo')) {
                $table->boolean('public_marketplace_show_hero_promo')->default(true);
            }
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_hero_promo_label')) {
                $table->string('public_marketplace_hero_promo_label', 120)->nullable();
            }
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_hero_promo_title')) {
                $table->string('public_marketplace_hero_promo_title', 255)->nullable();
            }
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_hero_promo_subtitle')) {
                $table->string('public_marketplace_hero_promo_subtitle', 500)->nullable();
            }
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_hero_promo_cta_text')) {
                $table->string('public_marketplace_hero_promo_cta_text', 120)->nullable();
            }
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_hero_promo_cta_target')) {
                $table->string('public_marketplace_hero_promo_cta_target', 255)->nullable();
            }
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_hero_promo_image')) {
                $table->string('public_marketplace_hero_promo_image', 2048)->nullable();
            }

            // Deals carousel ------------------------------------------------
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_show_deals_carousel')) {
                $table->boolean('public_marketplace_show_deals_carousel')->default(true);
            }
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_deals_title')) {
                $table->string('public_marketplace_deals_title', 255)->nullable();
            }
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_deals_subtitle')) {
                $table->string('public_marketplace_deals_subtitle', 500)->nullable();
            }
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_deals_limit')) {
                $table->unsignedTinyInteger('public_marketplace_deals_limit')->default(6);
            }

            // Listings display ----------------------------------------------
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_show_featured_section')) {
                $table->boolean('public_marketplace_show_featured_section')->default(true);
            }
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_show_sponsored_section')) {
                $table->boolean('public_marketplace_show_sponsored_section')->default(true);
            }
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_show_rating')) {
                $table->boolean('public_marketplace_show_rating')->default(true);
            }
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_show_review_count')) {
                $table->boolean('public_marketplace_show_review_count')->default(true);
            }
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_show_delivery_time')) {
                $table->boolean('public_marketplace_show_delivery_time')->default(true);
            }
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_show_price_level')) {
                $table->boolean('public_marketplace_show_price_level')->default(true);
            }
            if (!Schema::hasColumn('platform_settings', 'public_marketplace_show_tags')) {
                $table->boolean('public_marketplace_show_tags')->default(true);
            }
        });
    }

    public function down(): void
    {
        Schema::table('platform_settings', function (Blueprint $table) {
            $columns = [
                'public_marketplace_show_tags',
                'public_marketplace_show_price_level',
                'public_marketplace_show_delivery_time',
                'public_marketplace_show_review_count',
                'public_marketplace_show_rating',
                'public_marketplace_show_sponsored_section',
                'public_marketplace_show_featured_section',
                'public_marketplace_deals_limit',
                'public_marketplace_deals_subtitle',
                'public_marketplace_deals_title',
                'public_marketplace_show_deals_carousel',
                'public_marketplace_hero_promo_image',
                'public_marketplace_hero_promo_cta_target',
                'public_marketplace_hero_promo_cta_text',
                'public_marketplace_hero_promo_subtitle',
                'public_marketplace_hero_promo_title',
                'public_marketplace_hero_promo_label',
                'public_marketplace_show_hero_promo',
                'public_marketplace_category_order',
                'public_marketplace_show_categories',
                'public_marketplace_show_location_label',
                'public_marketplace_search_placeholder',
                'public_marketplace_subheading',
                'public_marketplace_heading',
                'public_marketplace_enabled',
            ];

            foreach ($columns as $column) {
                if (Schema::hasColumn('platform_settings', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
