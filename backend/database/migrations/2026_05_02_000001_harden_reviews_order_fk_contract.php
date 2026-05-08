<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('reviews')) {
            return;
        }

        if (Schema::hasColumn('reviews', 'order_id')) {
            DB::table('reviews')->whereNull('order_id')->delete();
        }

        Schema::table('reviews', function (Blueprint $table) {
            try {
                $table->dropForeign(['order_id']);
            } catch (\Throwable $e) {
                // ignore if missing
            }
        });

        Schema::table('reviews', function (Blueprint $table) {
            $table->unsignedBigInteger('order_id')->nullable(false)->change();
        });

        Schema::table('reviews', function (Blueprint $table) {
            try {
                $table->dropUnique('reviews_order_id_unique');
            } catch (\Throwable $e) {
                // ignore if missing
            }
            $table->unique('order_id');
            $table->foreign('order_id')->references('id')->on('orders')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('reviews') || !Schema::hasColumn('reviews', 'order_id')) {
            return;
        }

        Schema::table('reviews', function (Blueprint $table) {
            try {
                $table->dropForeign(['order_id']);
            } catch (\Throwable $e) {
                // ignore if missing
            }
        });

        Schema::table('reviews', function (Blueprint $table) {
            $table->unsignedBigInteger('order_id')->nullable()->change();
            $table->foreign('order_id')->references('id')->on('orders')->nullOnDelete();
        });
    }
};

