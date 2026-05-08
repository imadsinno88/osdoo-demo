<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Adds item_kind (food | retail) to the items table.
 *
 * Backfill logic:
 *   grocery | store  →  retail   (all their items are packaged products)
 *   restaurant | food →  food    (already the column default — no update needed)
 *   hybrid           →  food    (safe legacy default; owners reclassify via dashboard)
 *   NULL / empty     →  food    (column default)
 *
 * The UPDATE uses a subquery (not a JOIN) so it runs correctly on
 * both MySQL and SQLite (used in the test environment).
 */
return new class extends Migration
{
    public function up(): void
    {
        // Step 1 — Add the column. Idempotent: skip if already present.
        if (! Schema::hasColumn('items', 'item_kind')) {
            Schema::table('items', function (Blueprint $table) {
                // Placed immediately after is_available for logical grouping.
                $table->string('item_kind', 20)->default('food')->after('is_available');
            });
        }

        // Step 2 — Back-fill: set item_kind = 'retail' for every item that
        // belongs to a grocery or store restaurant. Restaurant and hybrid
        // restaurants keep the column default of 'food'.
        if (
            Schema::hasTable('restaurants')
            && Schema::hasColumn('restaurants', 'business_mode')
            && Schema::hasColumn('items', 'item_kind')
        ) {
            DB::statement("
                UPDATE items
                SET item_kind = 'retail'
                WHERE item_kind = 'food'
                  AND restaurant_id IN (
                      SELECT id
                      FROM restaurants
                      WHERE business_mode IN ('grocery', 'store')
                  )
            ");
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('items', 'item_kind')) {
            Schema::table('items', function (Blueprint $table) {
                $table->dropColumn('item_kind');
            });
        }
    }
};
