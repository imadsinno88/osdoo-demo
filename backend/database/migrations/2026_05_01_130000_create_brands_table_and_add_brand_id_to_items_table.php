<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('brands')) {
            Schema::create('brands', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('restaurant_id');
                $table->string('name');
                $table->string('slug');
                $table->boolean('is_active')->default(true);
                $table->timestamps();

                $table->foreign('restaurant_id')
                    ->references('id')
                    ->on('restaurants')
                    ->onDelete('cascade');

                $table->unique(['restaurant_id', 'name']);
                $table->unique(['restaurant_id', 'slug']);
            });
        }

        if (Schema::hasTable('items') && !Schema::hasColumn('items', 'brand_id')) {
            Schema::table('items', function (Blueprint $table) {
                $table->unsignedBigInteger('brand_id')->nullable()->after('category_id');
                $table->foreign('brand_id')
                    ->references('id')
                    ->on('brands')
                    ->nullOnDelete();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('items') && Schema::hasColumn('items', 'brand_id')) {
            Schema::table('items', function (Blueprint $table) {
                try {
                    $table->dropForeign(['brand_id']);
                } catch (\Throwable $error) {
                    // Ignore missing constraint names on legacy databases.
                }
                $table->dropColumn('brand_id');
            });
        }

        Schema::dropIfExists('brands');
    }
};
