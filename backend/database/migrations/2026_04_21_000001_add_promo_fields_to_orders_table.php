<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Promo Persistence — additive fields on the orders table.
 *
 * Stores the applied promo code + computed discount alongside each
 * order so receipts, tracking, and admin analytics can show the real
 * redemption without recomputing from the promo table.
 *
 * Guard rails:
 *   - `Schema::hasColumn` keeps the migration idempotent.
 *   - Fields are nullable / zero-default so orders placed BEFORE this
 *     migration remain valid and readable.
 *   - No change to subtotal, delivery_fee, or total columns; the
 *     order total is stored after the discount is applied, matching
 *     what the customer actually paid.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (!Schema::hasColumn('orders', 'promo_code')) {
                $table->string('promo_code', 64)->nullable()->after('notes');
            }

            if (!Schema::hasColumn('orders', 'discount_amount')) {
                $table->decimal('discount_amount', 18, 2)->default(0)->after('promo_code');
            }
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (Schema::hasColumn('orders', 'discount_amount')) {
                $table->dropColumn('discount_amount');
            }

            if (Schema::hasColumn('orders', 'promo_code')) {
                $table->dropColumn('promo_code');
            }
        });
    }
};
