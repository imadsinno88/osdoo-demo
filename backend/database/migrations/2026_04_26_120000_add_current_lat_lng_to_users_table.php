<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('users')) {
            return;
        }

        if (! Schema::hasColumn('users', 'current_lat')) {
            Schema::table('users', function (Blueprint $table) {
                $table->decimal('current_lat', 10, 7)->nullable();
            });
        }
        if (! Schema::hasColumn('users', 'current_lng')) {
            Schema::table('users', function (Blueprint $table) {
                $table->decimal('current_lng', 10, 7)->nullable();
            });
        }
    }

    public function down(): void
    {
        if (! Schema::hasTable('users')) {
            return;
        }

        if (Schema::hasColumn('users', 'current_lng')) {
            Schema::table('users', function (Blueprint $table) {
                $table->dropColumn('current_lng');
            });
        }
        if (Schema::hasColumn('users', 'current_lat')) {
            Schema::table('users', function (Blueprint $table) {
                $table->dropColumn('current_lat');
            });
        }
    }
};
