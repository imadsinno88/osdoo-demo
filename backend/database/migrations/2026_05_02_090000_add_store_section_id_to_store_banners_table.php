<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('store_banners') || Schema::hasColumn('store_banners', 'store_section_id')) {
            return;
        }

        Schema::table('store_banners', function (Blueprint $table) {
            $table->foreignId('store_section_id')
                ->nullable()
                ->after('placement')
                ->constrained('store_sections')
                ->nullOnDelete();

            $table->index(['restaurant_id', 'placement', 'store_section_id'], 'store_banners_rest_place_section_idx');
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('store_banners') || !Schema::hasColumn('store_banners', 'store_section_id')) {
            return;
        }

        Schema::table('store_banners', function (Blueprint $table) {
            $table->dropIndex('store_banners_rest_place_section_idx');
            $table->dropConstrainedForeignId('store_section_id');
        });
    }
};
