<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('marketplace_categories')) {
            Schema::create('marketplace_categories', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('restaurant_id')->nullable();
                $table->unsignedBigInteger('parent_id')->nullable();
                $table->string('name');
                $table->string('slug')->unique();
                $table->boolean('is_active')->default(true);
                $table->unsignedInteger('sort_order')->default(0);
                $table->timestamps();

                $table->foreign('restaurant_id')
                    ->references('id')
                    ->on('restaurants')
                    ->nullOnDelete();

                $table->foreign('parent_id')
                    ->references('id')
                    ->on('marketplace_categories')
                    ->nullOnDelete();

                $table->index(['restaurant_id', 'parent_id', 'sort_order'], 'marketplace_categories_scope_sort_idx');
            });
        }

        if (Schema::hasTable('items') && !Schema::hasColumn('items', 'marketplace_category_id')) {
            Schema::table('items', function (Blueprint $table) {
                $table->unsignedBigInteger('marketplace_category_id')->nullable()->after('brand_id');
                $table->foreign('marketplace_category_id')
                    ->references('id')
                    ->on('marketplace_categories')
                    ->nullOnDelete();
            });
        }

        if (
            Schema::hasTable('store_sections')
            && Schema::hasColumn('store_sections', 'marketplace_category_id')
            && !$this->foreignKeyExists('store_sections', 'store_sections_marketplace_category_id_foreign')
        ) {
            Schema::table('store_sections', function (Blueprint $table) {
                $table->foreign('marketplace_category_id')
                    ->references('id')
                    ->on('marketplace_categories')
                    ->nullOnDelete();
            });
        }

        $this->seedDefaultMarketplaceCategories();
    }

    public function down(): void
    {
        if (Schema::hasTable('items') && Schema::hasColumn('items', 'marketplace_category_id')) {
            Schema::table('items', function (Blueprint $table) {
                try {
                    $table->dropForeign(['marketplace_category_id']);
                } catch (\Throwable $error) {
                    // Ignore legacy constraint naming differences.
                }

                $table->dropColumn('marketplace_category_id');
            });
        }

        Schema::dropIfExists('marketplace_categories');
    }

    private function seedDefaultMarketplaceCategories(): void
    {
        if (!Schema::hasTable('marketplace_categories')) {
            return;
        }

        $groceryId = $this->upsertGlobalCategory('Grocery', 'grocery', null, 10);
        $this->upsertGlobalCategory('Beauty', 'beauty', null, 20);
        $this->upsertGlobalCategory('Electronics', 'electronics', null, 30);

        $fruitsId = $this->upsertGlobalCategory('Fruits & Vegetables', 'fruits-vegetables', $groceryId, 10);
        $meatFishId = $this->upsertGlobalCategory('Meat & Fish', 'meat-fish', $groceryId, 20);

        $this->upsertGlobalCategory('Fresh Chicken', 'fresh-chicken', $meatFishId, 10);
        $this->upsertGlobalCategory('Fresh Meat', 'fresh-meat', $meatFishId, 20);
        $this->upsertGlobalCategory('Fresh Fish', 'fresh-fish', $meatFishId, 30);
        $this->upsertGlobalCategory('Frozen Chicken', 'frozen-chicken', $meatFishId, 40);
        $this->upsertGlobalCategory('Frozen Beef', 'frozen-beef', $meatFishId, 50);

        if ($fruitsId) {
            DB::table('marketplace_categories')
                ->where('id', $fruitsId)
                ->update(['is_active' => true]);
        }
    }

    private function upsertGlobalCategory(string $name, string $slug, ?int $parentId, int $sortOrder): ?int
    {
        $table = DB::table('marketplace_categories');
        $now = now();

        $existing = $table->where('slug', $slug)->first();

        if ($existing) {
            $table->where('id', $existing->id)->update([
                'restaurant_id' => null,
                'parent_id' => $parentId,
                'name' => $name,
                'is_active' => true,
                'sort_order' => $sortOrder,
                'updated_at' => $now,
            ]);

            return (int) $existing->id;
        }

        return (int) $table->insertGetId([
            'restaurant_id' => null,
            'parent_id' => $parentId,
            'name' => $name,
            'slug' => Str::slug($slug) ?: $slug,
            'is_active' => true,
            'sort_order' => $sortOrder,
            'created_at' => $now,
            'updated_at' => $now,
        ]);
    }

    private function foreignKeyExists(string $table, string $constraint): bool
    {
        $database = DB::getDatabaseName();

        return DB::table('information_schema.TABLE_CONSTRAINTS')
            ->where('CONSTRAINT_SCHEMA', $database)
            ->where('TABLE_NAME', $table)
            ->where('CONSTRAINT_NAME', $constraint)
            ->where('CONSTRAINT_TYPE', 'FOREIGN KEY')
            ->exists();
    }
};
