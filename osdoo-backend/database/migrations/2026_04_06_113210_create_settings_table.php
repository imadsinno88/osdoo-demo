<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('settings', function (Blueprint $table) {
            $table->id();

            $table->string('name')->nullable();
            $table->string('email')->nullable();
            $table->string('phone')->nullable();
            $table->string('whatsapp')->nullable();
            $table->text('address')->nullable();

            $table->string('brand_name')->nullable();
            $table->text('description')->nullable();
            $table->string('primary_color')->default('#0ea5e9');
            $table->string('secondary_color')->default('#0f172a');
            $table->string('logo_url')->nullable();

            $table->boolean('accepts_orders')->default(true);
            $table->boolean('enable_table_order')->default(true);
            $table->boolean('enable_pickup')->default(true);
            $table->boolean('enable_delivery')->default(true);

            $table->time('opening_time')->nullable();
            $table->time('closing_time')->nullable();
            $table->boolean('use_schedule')->default(true);

            $table->integer('min_order')->default(0);
            $table->integer('delivery_fee')->default(0);
            $table->integer('delivery_time')->default(30);

            $table->boolean('cash')->default(true);
            $table->boolean('whish_money')->default(true);
            $table->boolean('card_ready')->default(false);

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('settings');
    }
};