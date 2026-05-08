<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Phase 1 Marketplace Activation — listing display fields.
 *
 * Adds the five per-restaurant columns that power the Admin Public
 * Marketplace listing toggles (price level, tags, promo, free delivery).
 * Every column is additive, schema-guarded, and has a safe nullable /
 * boolean-false default so existing restaurants keep working unchanged.
 *
 * delivery_time is NOT added here — it already exists on the `settings`
 * table (default 30) and is exposed via the public API in Phase 1.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('restaurants')) {
            return;
        }

        Schema::table('restaurants', function (Blueprint $table) {
            // Price level indicator: 1 ($) – 4 ($$$$). Null = not set.
            if (! Schema::hasColumn('restaurants', 'price_level')) {
                $table->unsignedTinyInteger('price_level')->nullable()->after('listing_priority');
            }

            // Admin-curated JSON array of short tag strings shown on cards.
            if (! Schema::hasColumn('restaurants', 'marketplace_tags')) {
                $table->json('marketplace_tags')->nullable()->after('price_level');
            }

            // Integer 0–100. Null = no discount badge on deals carousel.
            if (! Schema::hasColumn('restaurants', 'discount_percent')) {
                $table->unsignedTinyInteger('discount_percent')->nullable()->after('marketplace_tags');
            }

            // Short promo copy shown on the deals carousel card.
            if (! Schema::hasColumn('restaurants', 'promo_label')) {
                $table->string('promo_label', 120)->nullable()->after('discount_percent');
            }

            // Free delivery flag — triggers "Free Delivery" badge on deals carousel.
            if (! Schema::hasColumn('restaurants', 'has_free_delivery')) {
                $table->boolean('has_free_delivery')->default(false)->after('promo_label');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('restaurants')) {
            return;
        }

        Schema::table('restaurants', function (Blueprint $table) {
            foreach ([
                'has_free_delivery',
                'promo_label',
                'discount_percent',
                'marketplace_tags',
                'price_level',
            ] as $column) {
                if (Schema::hasColumn('restaurants', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
