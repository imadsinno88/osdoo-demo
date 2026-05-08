<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('restaurants', function (Blueprint $table) {
            if (!Schema::hasColumn('restaurants', 'is_verified')) {
                $table->boolean('is_verified')->default(false)->after('is_active');
            }

            if (!Schema::hasColumn('restaurants', 'plan')) {
                $table->string('plan')->default('free')->after('is_verified');
            }
        });
    }

    public function down(): void
    {
        Schema::table('restaurants', function (Blueprint $table) {
            if (Schema::hasColumn('restaurants', 'is_verified')) {
                $table->dropColumn('is_verified');
            }

            if (Schema::hasColumn('restaurants', 'plan')) {
                $table->dropColumn('plan');
            }
        });
    }
};