<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Currency System — Phase C1 (Foundation).
 *
 * Adds multi-currency configuration fields to the per-restaurant `settings`
 * table. This migration is strictly additive:
 *   - It does NOT modify any existing column.
 *   - It does NOT touch the legacy `currency` column already in `$fillable`
 *     (added by an earlier migration for payment/system-level flows).
 *   - Each column is guarded with `Schema::hasColumn` so the migration is
 *     safe to re-run on environments where fields were partially added.
 *
 * These fields back the new "Currency" settings screen. No order, price,
 * payment, or calculation logic depends on them in this phase.
 */
return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasTable('settings')) {
            return;
        }

        Schema::table('settings', function (Blueprint $table) {
            if (!Schema::hasColumn('settings', 'base_currency')) {
                $table->string('base_currency', 10)->default('USD')->after('card_ready');
            }

            if (!Schema::hasColumn('settings', 'secondary_currency')) {
                $table->string('secondary_currency', 10)->default('LBP')->after('base_currency');
            }

            if (!Schema::hasColumn('settings', 'show_secondary_currency')) {
                $table->boolean('show_secondary_currency')->default(false)->after('secondary_currency');
            }

            if (!Schema::hasColumn('settings', 'exchange_rate')) {
                $table->decimal('exchange_rate', 14, 4)->nullable()->after('show_secondary_currency');
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('settings')) {
            return;
        }

        Schema::table('settings', function (Blueprint $table) {
            foreach (
                ['exchange_rate', 'show_secondary_currency', 'secondary_currency', 'base_currency']
                as $column
            ) {
                if (Schema::hasColumn('settings', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
