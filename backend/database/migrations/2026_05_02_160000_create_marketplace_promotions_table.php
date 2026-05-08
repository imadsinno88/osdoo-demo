<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('marketplace_promotions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('restaurant_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->string('type', 20);
            $table->decimal('value', 10, 2);
            $table->string('applies_to', 20);
            $table->foreignId('item_id')->nullable()->constrained('items')->nullOnDelete();
            $table->foreignId('marketplace_category_id')->nullable()->constrained('marketplace_categories')->nullOnDelete();
            $table->foreignId('brand_id')->nullable()->constrained('brands')->nullOnDelete();
            $table->dateTime('starts_at')->nullable();
            $table->dateTime('ends_at')->nullable();
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();

            $table->index(['restaurant_id', 'is_active', 'starts_at', 'ends_at'], 'marketplace_promotions_active_window_idx');
            $table->index(['restaurant_id', 'applies_to'], 'marketplace_promotions_scope_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('marketplace_promotions');
    }
};
