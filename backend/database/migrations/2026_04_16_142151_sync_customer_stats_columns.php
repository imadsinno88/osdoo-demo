<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('customers', function (Blueprint $table) {
            if (!Schema::hasColumn('customers', 'total_orders')) {
                $table->unsignedInteger('total_orders')->default(0)->after('tags');
            }

            if (!Schema::hasColumn('customers', 'total_spent')) {
                $table->decimal('total_spent', 12, 2)->default(0)->after('total_orders');
            }

            if (!Schema::hasColumn('customers', 'last_order_at')) {
                $table->timestamp('last_order_at')->nullable()->after('total_spent');
            }

            if (!Schema::hasColumn('customers', 'notes')) {
                $table->text('notes')->nullable()->after('address');
            }

            if (!Schema::hasColumn('customers', 'tags')) {
                $table->json('tags')->nullable()->after('notes');
            }

            if (!Schema::hasColumn('customers', 'email')) {
                $table->string('email')->nullable()->after('phone');
            }

            if (!Schema::hasColumn('customers', 'is_guest')) {
                $table->boolean('is_guest')->default(true)->after('last_order_at');
            }

            if (!Schema::hasColumn('customers', 'accepts_marketing')) {
                $table->boolean('accepts_marketing')->default(false)->after('is_guest');
            }

            if (!Schema::hasColumn('customers', 'whatsapp_opt_in')) {
                $table->boolean('whatsapp_opt_in')->default(false)->after('accepts_marketing');
            }
        });

        if (Schema::hasColumn('customers', 'orders_count') && Schema::hasColumn('customers', 'total_orders')) {
            DB::statement('UPDATE customers SET total_orders = COALESCE(orders_count, 0) WHERE total_orders = 0');
        }

        if (Schema::hasTable('orders') && Schema::hasColumn('orders', 'customer_id')) {
            DB::statement("
                UPDATE customers c
                LEFT JOIN (
                    SELECT
                        customer_id,
                        COUNT(*) as orders_total,
                        COALESCE(SUM(total), 0) as spent_total,
                        MAX(created_at) as last_order_date
                    FROM orders
                    WHERE customer_id IS NOT NULL
                    GROUP BY customer_id
                ) o ON o.customer_id = c.id
                SET
                    c.total_orders = COALESCE(o.orders_total, c.total_orders, 0),
                    c.total_spent = COALESCE(o.spent_total, c.total_spent, 0),
                    c.last_order_at = COALESCE(o.last_order_date, c.last_order_at)
            ");
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // do not drop columns here to avoid data loss on existing installations
    }
};