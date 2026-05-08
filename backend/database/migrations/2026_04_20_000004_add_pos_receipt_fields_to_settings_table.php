<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * POS Settings — receipt & print configuration.
 *
 * Adds three additive, per-restaurant fields to the `settings` table so
 * owners can control in-dashboard POS receipt behaviour without any
 * runtime feature-flag or schema coupling:
 *
 *   - receipt_width       preferred paper size used by the POS receipt
 *                         modal ("58" or "80", matching CSS thermal
 *                         classes already implemented in
 *                         PosReceiptModal).
 *   - show_receipt_logo   whether the POS receipt renders the
 *                         restaurant logo at the top. When false the
 *                         receipt falls back to the uppercase name.
 *   - auto_print_receipt  whether a successful POS order should open
 *                         the print dialog automatically after the
 *                         receipt modal appears. Manual printing stays
 *                         available.
 *
 * This migration is strictly additive:
 *   - It does NOT modify any existing column.
 *   - Each column is guarded with `Schema::hasColumn` so partial
 *     re-runs on already-upgraded environments remain safe.
 *   - No other table, model, order, price, or payment logic depends on
 *     these columns.
 */
return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasTable('settings')) {
            return;
        }

        Schema::table('settings', function (Blueprint $table) {
            if (!Schema::hasColumn('settings', 'receipt_width')) {
                $table->string('receipt_width', 8)->default('80')->after('exchange_rate');
            }

            if (!Schema::hasColumn('settings', 'show_receipt_logo')) {
                $table->boolean('show_receipt_logo')->default(true)->after('receipt_width');
            }

            if (!Schema::hasColumn('settings', 'auto_print_receipt')) {
                $table->boolean('auto_print_receipt')->default(false)->after('show_receipt_logo');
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
                ['auto_print_receipt', 'show_receipt_logo', 'receipt_width']
                as $column
            ) {
                if (Schema::hasColumn('settings', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
