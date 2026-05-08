<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Business Mode — additive foundation.
 *
 * Adds a single nullable-safe `business_mode` column to the restaurants
 * table so each restaurant can declare whether it operates as a
 * traditional food restaurant (`food`), a grocery shop (`grocery`) or
 * a hybrid of both (`hybrid`). The column is additive only and default
 * `food`, which preserves the exact behaviour of every existing
 * restaurant row (all of them continue to be treated as food).
 *
 * Intentionally uses a plain string + CHECK-less column instead of a
 * native ENUM so future modes can be added without painful schema
 * migrations, and so SQLite-based test environments stay compatible.
 * Allowed values are enforced at the application layer (controllers).
 */
return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('restaurants')) {
            return;
        }

        Schema::table('restaurants', function (Blueprint $table) {
            if (!Schema::hasColumn('restaurants', 'business_mode')) {
                $table->string('business_mode', 20)->default('food');
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('restaurants')) {
            return;
        }

        Schema::table('restaurants', function (Blueprint $table) {
            if (Schema::hasColumn('restaurants', 'business_mode')) {
                $table->dropColumn('business_mode');
            }
        });
    }
};
