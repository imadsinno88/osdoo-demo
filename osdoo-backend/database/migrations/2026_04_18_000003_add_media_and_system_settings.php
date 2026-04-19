<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('restaurants') && !Schema::hasColumn('restaurants', 'cover_image')) {
            Schema::table('restaurants', function (Blueprint $table) {
                $table->string('cover_image')->nullable()->after('phone');
            });
        }

        if (Schema::hasTable('categories') && !Schema::hasColumn('categories', 'image')) {
            Schema::table('categories', function (Blueprint $table) {
                $table->string('image')->nullable()->after('name');
            });
        }

        if (!Schema::hasTable('system_settings')) {
            Schema::create('system_settings', function (Blueprint $table) {
                $table->id();
                $table->string('app_name')->default('Osdoo');
                $table->string('support_email')->nullable();
                $table->string('currency', 10)->default('USD');
                $table->string('timezone')->default('UTC');
                $table->timestamps();
            });
        }

        if (Schema::hasTable('system_settings') && DB::table('system_settings')->count() === 0) {
            DB::table('system_settings')->insert([
                'app_name' => 'Osdoo',
                'currency' => 'USD',
                'timezone' => 'UTC',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('system_settings');

        if (Schema::hasTable('categories') && Schema::hasColumn('categories', 'image')) {
            Schema::table('categories', function (Blueprint $table) {
                $table->dropColumn('image');
            });
        }

        if (Schema::hasTable('restaurants') && Schema::hasColumn('restaurants', 'cover_image')) {
            Schema::table('restaurants', function (Blueprint $table) {
                $table->dropColumn('cover_image');
            });
        }
    }
};
