<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('order_items')) {
            return;
        }

        Schema::table('order_items', function (Blueprint $table) {
            if (!Schema::hasColumn('order_items', 'item_name')) {
                $table->string('item_name')->nullable()->after('order_id');
            }

            if (!Schema::hasColumn('order_items', 'price')) {
                $table->decimal('price', 10, 2)->default(0)->after('quantity');
            }

            if (!Schema::hasColumn('order_items', 'unit_price')) {
                $table->decimal('unit_price', 10, 2)->nullable()->after('price');
            }

            if (!Schema::hasColumn('order_items', 'total_price')) {
                $table->decimal('total_price', 10, 2)->nullable()->after('unit_price');
            }
        });

        // Fill missing values safely
        DB::statement("
            UPDATE order_items
            SET item_name = COALESCE(NULLIF(item_name, ''), 'Item')
        ");

        DB::statement("
            UPDATE order_items
            SET price = COALESCE(price, unit_price, 0)
        ");

        DB::statement("
            UPDATE order_items
            SET unit_price = COALESCE(unit_price, price, 0)
        ");

        DB::statement("
            UPDATE order_items
            SET total_price = COALESCE(total_price, price * quantity, 0)
        ");

        // Make required columns strict after backfill
        try {
            DB::statement("ALTER TABLE order_items MODIFY item_name VARCHAR(255) NOT NULL");
        } catch (\Throwable $e) {
        }

        try {
            DB::statement("ALTER TABLE order_items MODIFY price DECIMAL(10,2) NOT NULL DEFAULT 0");
        } catch (\Throwable $e) {
        }

        try {
            DB::statement("ALTER TABLE order_items MODIFY unit_price DECIMAL(10,2) NULL");
        } catch (\Throwable $e) {
        }

        try {
            DB::statement("ALTER TABLE order_items MODIFY total_price DECIMAL(10,2) NULL");
        } catch (\Throwable $e) {
        }
    }

    public function down(): void
    {
        // Intentionally no destructive rollback
    }
};