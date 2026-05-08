<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('store_sections', function (Blueprint $table) {
            $table->string('subtitle')->nullable()->after('title');
            $table->string('source_type', 20)->default('auto')->after('type');
        });

        DB::table('store_sections')
            ->where('type', 'category')
            ->update(['source_type' => 'category']);

        DB::table('store_sections')
            ->where('type', 'custom')
            ->update(['source_type' => 'manual']);

        DB::table('store_sections')
            ->where('type', 'featured')
            ->update(['source_type' => 'auto']);

        Schema::create('store_section_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_section_id')->constrained('store_sections')->cascadeOnDelete();
            $table->foreignId('item_id')->constrained()->cascadeOnDelete();
            $table->integer('sort_order')->default(0);

            $table->unique(['store_section_id', 'item_id']);
            $table->index(['store_section_id', 'sort_order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('store_section_items');

        Schema::table('store_sections', function (Blueprint $table) {
            $table->dropColumn(['subtitle', 'source_type']);
        });
    }
};
