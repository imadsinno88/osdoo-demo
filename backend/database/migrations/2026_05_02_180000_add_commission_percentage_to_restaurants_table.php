<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('restaurants')) {
            return;
        }

        Schema::table('restaurants', function (Blueprint $table) {
            if (! Schema::hasColumn('restaurants', 'commission_percentage')) {
                $table->decimal('commission_percentage', 5, 2)->nullable()->after('feature_overrides');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('restaurants') || ! Schema::hasColumn('restaurants', 'commission_percentage')) {
            return;
        }

        Schema::table('restaurants', function (Blueprint $table) {
            $table->dropColumn('commission_percentage');
        });
    }
};
