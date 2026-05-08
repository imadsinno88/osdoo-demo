<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('store_banners', function (Blueprint $table) {
            $table->id();
            $table->foreignId('restaurant_id')->constrained()->cascadeOnDelete();
            $table->string('title')->nullable();
            $table->string('image_path');
            $table->string('placement', 64);
            $table->foreignId('store_section_id')->nullable()->constrained('store_sections')->nullOnDelete();
            $table->string('link_type', 64)->nullable();
            $table->string('link_value', 2048)->nullable();
            $table->boolean('is_active')->default(true);
            $table->integer('sort_order')->default(0);
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->timestamps();

            $table->index(['restaurant_id', 'placement', 'is_active']);
            $table->index(['restaurant_id', 'placement', 'store_section_id'], 'store_banners_rest_place_section_idx');
            $table->index(['restaurant_id', 'sort_order']);
            $table->index('starts_at');
            $table->index('ends_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('store_banners');
    }
};
