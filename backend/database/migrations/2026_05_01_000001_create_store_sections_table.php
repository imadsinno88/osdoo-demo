<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('store_sections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('restaurant_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->enum('type', ['featured', 'category', 'custom'])->default('featured');
            $table->unsignedBigInteger('marketplace_category_id')->nullable();
            $table->boolean('is_active')->default(true);
            $table->integer('sort_order')->default(0);
            $table->unsignedSmallInteger('items_limit')->nullable();
            $table->enum('layout', ['horizontal', 'grid'])->default('horizontal');
            $table->timestamps();

            $table->index(['restaurant_id', 'is_active', 'sort_order']);
            $table->index('marketplace_category_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('store_sections');
    }
};
