<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Marketplace Flags — additive foundation.
 *
 * Introduces the real source-of-truth columns used by the public
 * marketplace listing page and the Super Admin control surface.
 * Every column is additive, schema-guarded, and has a safe default
 * so existing restaurants simply inherit `not featured / not
 * sponsored / no expiry / priority 0` — which matches the prior
 * behaviour of the listing endpoint.
 *
 * Intentionally NOT touched here:
 *   - `is_verified`: already exists on the restaurants table and is
 *     the source of truth for the verification badge.
 *   - unrelated columns: we only ADD new columns, never rewrite.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('restaurants')) {
            return;
        }

        Schema::table('restaurants', function (Blueprint $table) {
            if (!Schema::hasColumn('restaurants', 'is_featured')) {
                $table->boolean('is_featured')->default(false);
            }

            if (!Schema::hasColumn('restaurants', 'is_sponsored')) {
                $table->boolean('is_sponsored')->default(false);
            }

            if (!Schema::hasColumn('restaurants', 'listing_priority')) {
                $table->integer('listing_priority')->default(0);
            }

            if (!Schema::hasColumn('restaurants', 'featured_until')) {
                $table->timestamp('featured_until')->nullable();
            }

            if (!Schema::hasColumn('restaurants', 'sponsored_until')) {
                $table->timestamp('sponsored_until')->nullable();
            }
        });

        // Helpful index for marketplace ordering (sponsored/featured
        // first, then by priority). Created separately so we can
        // guard against duplicate index names on reruns.
        if (Schema::hasColumn('restaurants', 'listing_priority')) {
            Schema::table('restaurants', function (Blueprint $table) {
                try {
                    $table->index(
                        ['is_sponsored', 'is_featured', 'listing_priority'],
                        'restaurants_marketplace_order_idx'
                    );
                } catch (\Throwable $e) {
                    // Index already exists — safe to ignore.
                }
            });
        }
    }

    public function down(): void
    {
        if (!Schema::hasTable('restaurants')) {
            return;
        }

        Schema::table('restaurants', function (Blueprint $table) {
            try {
                $table->dropIndex('restaurants_marketplace_order_idx');
            } catch (\Throwable $e) {
                // Index wasn't present — safe to ignore.
            }

            foreach (
                ['sponsored_until', 'featured_until', 'listing_priority', 'is_sponsored', 'is_featured']
                as $column
            ) {
                if (Schema::hasColumn('restaurants', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
