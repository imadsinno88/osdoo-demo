<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('items', function (Blueprint $table) {
            if (! Schema::hasColumn('items', 'orders_count')) {
                $table->unsignedInteger('orders_count')->default(0)->after('is_available');
            }

            if (! Schema::hasColumn('items', 'views_count')) {
                $table->unsignedInteger('views_count')->default(0)->after('orders_count');
            }

            if (! Schema::hasColumn('items', 'last_ordered_at')) {
                $table->timestamp('last_ordered_at')->nullable()->after('views_count');
            }
        });
    }

    public function down(): void
    {
        Schema::table('items', function (Blueprint $table) {
            if (Schema::hasColumn('items', 'last_ordered_at')) {
                $table->dropColumn('last_ordered_at');
            }

            if (Schema::hasColumn('items', 'views_count')) {
                $table->dropColumn('views_count');
            }

            if (Schema::hasColumn('items', 'orders_count')) {
                $table->dropColumn('orders_count');
            }
        });
    }
};
