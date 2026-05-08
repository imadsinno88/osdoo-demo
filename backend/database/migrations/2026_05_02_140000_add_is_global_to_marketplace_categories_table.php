<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('marketplace_categories', function (Blueprint $table) {
            $table->boolean('is_global')
                ->default(false)
                ->after('restaurant_id')
                ->index();
        });

        DB::table('marketplace_categories')
            ->whereNull('restaurant_id')
            ->update(['is_global' => true]);
    }

    public function down(): void
    {
        Schema::table('marketplace_categories', function (Blueprint $table) {
            $table->dropIndex(['is_global']);
            $table->dropColumn('is_global');
        });
    }
};
