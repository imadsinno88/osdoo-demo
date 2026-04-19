<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('payment_transactions')) {
            return;
        }

        Schema::create('payment_transactions', function (Blueprint $table) {
            $table->id();

            $table->unsignedBigInteger('restaurant_id');
            $table->unsignedBigInteger('order_id');

            $table->string('payment_method', 50);
            $table->string('provider', 100)->nullable();
            $table->string('status', 50)->default('pending');

            $table->decimal('amount', 10, 2)->default(0);
            $table->string('currency', 10)->default('USD');

            $table->string('reference')->nullable();
            $table->text('payment_link')->nullable();

            $table->string('proof_image')->nullable();
            $table->text('proof_note')->nullable();

            $table->timestamp('verified_at')->nullable();
            $table->json('meta')->nullable();

            $table->timestamps();

            $table->index('restaurant_id');
            $table->index('order_id');
            $table->index('payment_method');
            $table->index('status');

            $table->foreign('restaurant_id')
                ->references('id')
                ->on('restaurants')
                ->cascadeOnDelete();

            $table->foreign('order_id')
                ->references('id')
                ->on('orders')
                ->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('payment_transactions')) {
            return;
        }

        Schema::dropIfExists('payment_transactions');
    }
};