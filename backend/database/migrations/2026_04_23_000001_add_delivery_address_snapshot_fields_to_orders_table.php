<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('orders')) {
            return;
        }

        Schema::table('orders', function (Blueprint $table) {
            if (!Schema::hasColumn('orders', 'delivery_address_id')) {
                $table->foreignId('delivery_address_id')
                    ->nullable()
                    ->constrained('addresses')
                    ->nullOnDelete();
            }

            if (!Schema::hasColumn('orders', 'delivery_address_line')) {
                $table->string('delivery_address_line')->nullable();
            }
            if (!Schema::hasColumn('orders', 'delivery_city')) {
                $table->string('delivery_city')->nullable();
            }
            if (!Schema::hasColumn('orders', 'delivery_lat')) {
                $table->decimal('delivery_lat', 10, 7)->nullable();
            }
            if (!Schema::hasColumn('orders', 'delivery_lng')) {
                $table->decimal('delivery_lng', 10, 7)->nullable();
            }
            if (!Schema::hasColumn('orders', 'delivery_building')) {
                $table->string('delivery_building')->nullable();
            }
            if (!Schema::hasColumn('orders', 'delivery_floor')) {
                $table->string('delivery_floor')->nullable();
            }
            if (!Schema::hasColumn('orders', 'delivery_note')) {
                $table->text('delivery_note')->nullable();
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('orders')) {
            return;
        }

        Schema::table('orders', function (Blueprint $table) {
            if (Schema::hasColumn('orders', 'delivery_address_id')) {
                try {
                    $table->dropForeign(['delivery_address_id']);
                } catch (\Throwable $e) {
                    // ignore
                }
            }

            foreach ([
                'delivery_note',
                'delivery_floor',
                'delivery_building',
                'delivery_lng',
                'delivery_lat',
                'delivery_city',
                'delivery_address_line',
                'delivery_address_id',
            ] as $column) {
                if (Schema::hasColumn('orders', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
