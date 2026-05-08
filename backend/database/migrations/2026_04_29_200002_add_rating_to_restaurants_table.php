<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('restaurants', function (Blueprint $table) {
            if (!Schema::hasColumn('restaurants', 'rating')) {
                $table->decimal('rating', 3, 2)->nullable()->after('has_free_delivery');
            }
            if (!Schema::hasColumn('restaurants', 'reviews_count')) {
                $table->unsignedInteger('reviews_count')->default(0)->after('rating');
            }
        });
    }

    public function down(): void
    {
        Schema::table('restaurants', function (Blueprint $table) {
            if (Schema::hasColumn('restaurants', 'rating')) {
                $table->dropColumn('rating');
            }
            if (Schema::hasColumn('restaurants', 'reviews_count')) {
                $table->dropColumn('reviews_count');
            }
        });
    }
};
