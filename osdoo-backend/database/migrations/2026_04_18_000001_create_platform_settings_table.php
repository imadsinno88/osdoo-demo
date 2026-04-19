<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('platform_settings')) {
            Schema::create('platform_settings', function (Blueprint $table) {
                $table->id();
                $table->string('platform_name')->default('Osdoo');
                $table->string('platform_logo')->nullable();
                $table->string('platform_favicon')->nullable();
                $table->string('support_email')->nullable();
                $table->string('support_phone')->nullable();
                $table->string('facebook_url')->nullable();
                $table->string('instagram_url')->nullable();
                $table->string('whatsapp_url')->nullable();
                $table->string('x_url')->nullable();
                $table->string('linkedin_url')->nullable();
                $table->timestamps();
            });
        }

        if (Schema::hasTable('platform_settings') && DB::table('platform_settings')->count() === 0) {
            DB::table('platform_settings')->insert([
                'platform_name' => 'Osdoo',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_settings');
    }
};
