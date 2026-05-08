<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('marketplace_category_overrides', function (Blueprint $table) {
            $table->id();
            $table->foreignId('category_id')
                ->constrained('marketplace_categories')
                ->cascadeOnDelete();
            $table->foreignId('restaurant_id')
                ->constrained()
                ->cascadeOnDelete();
            $table->string('image_path');
            $table->timestamps();

            $table->unique(['category_id', 'restaurant_id'], 'marketplace_category_override_unique');
            $table->index(['restaurant_id', 'category_id'], 'marketplace_category_override_restaurant_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('marketplace_category_overrides');
    }
};
