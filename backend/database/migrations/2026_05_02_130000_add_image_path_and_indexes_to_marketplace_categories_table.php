<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('marketplace_categories')) {
            return;
        }

        if (!Schema::hasColumn('marketplace_categories', 'image_path')) {
            Schema::table('marketplace_categories', function (Blueprint $table) {
                $table->string('image_path')->nullable()->after('slug');
            });
        }

        Schema::table('marketplace_categories', function (Blueprint $table) {
            if (!$this->indexExists('marketplace_categories', 'marketplace_categories_parent_id_idx')) {
                $table->index('parent_id', 'marketplace_categories_parent_id_idx');
            }

            if (!$this->indexExists('marketplace_categories', 'marketplace_categories_sort_order_idx')) {
                $table->index('sort_order', 'marketplace_categories_sort_order_idx');
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('marketplace_categories')) {
            return;
        }

        Schema::table('marketplace_categories', function (Blueprint $table) {
            if ($this->indexExists('marketplace_categories', 'marketplace_categories_parent_id_idx')) {
                $table->dropIndex('marketplace_categories_parent_id_idx');
            }

            if ($this->indexExists('marketplace_categories', 'marketplace_categories_sort_order_idx')) {
                $table->dropIndex('marketplace_categories_sort_order_idx');
            }
        });

        if (Schema::hasColumn('marketplace_categories', 'image_path')) {
            Schema::table('marketplace_categories', function (Blueprint $table) {
                $table->dropColumn('image_path');
            });
        }
    }

    private function indexExists(string $table, string $indexName): bool
{
    if (DB::connection()->getDriverName() === 'pgsql') {
        $result = DB::select(
            "SELECT 1 FROM pg_indexes WHERE tablename = ? AND indexname = ? LIMIT 1",
            [$table, $indexName]
        );

        return $result !== [];
    }

    $result = DB::select('SHOW INDEX FROM `' . $table . '` WHERE Key_name = ?', [$indexName]);

    return $result !== [];
}
};
