<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasTable('orders')) {
            return;
        }

        Schema::table('orders', function (Blueprint $table) {
            if (!Schema::hasColumn('orders', 'source')) {
                $table->string('source', 32)->nullable()->after('status');
            }

            if (!Schema::hasColumn('orders', 'served_by_user_id')) {
                $table->unsignedBigInteger('served_by_user_id')->nullable()->after('source');
            }

            if (!Schema::hasColumn('orders', 'cash_received')) {
                $table->decimal('cash_received', 10, 2)->nullable()->after('total');
            }

            if (!Schema::hasColumn('orders', 'cash_change')) {
                $table->decimal('cash_change', 10, 2)->nullable()->after('cash_received');
            }
        });

        // Add the FK constraint separately so it is skipped gracefully if the
        // column was created by a previous partial run or if the `users` table
        // is not in the same connection/schema in some environments.
        if (
            Schema::hasColumn('orders', 'served_by_user_id') &&
            Schema::hasTable('users')
        ) {
            try {
                Schema::table('orders', function (Blueprint $table) {
                    $table->foreign('served_by_user_id')
                        ->references('id')
                        ->on('users')
                        ->nullOnDelete();
                });
            } catch (\Throwable $e) {
                // FK already exists or cannot be added on this engine; ignore.
            }
        }
    }

    public function down(): void
    {
        if (!Schema::hasTable('orders')) {
            return;
        }

        Schema::table('orders', function (Blueprint $table) {
            try {
                $table->dropForeign(['served_by_user_id']);
            } catch (\Throwable $e) {
                // FK may not exist; ignore.
            }

            if (Schema::hasColumn('orders', 'cash_change')) {
                $table->dropColumn('cash_change');
            }

            if (Schema::hasColumn('orders', 'cash_received')) {
                $table->dropColumn('cash_received');
            }

            if (Schema::hasColumn('orders', 'served_by_user_id')) {
                $table->dropColumn('served_by_user_id');
            }

            if (Schema::hasColumn('orders', 'source')) {
                $table->dropColumn('source');
            }
        });
    }
};
