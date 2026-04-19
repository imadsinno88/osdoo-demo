<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('orders')) {
            if (!Schema::hasColumn('orders', 'restaurant_id') && Schema::hasColumn('orders', 'restaurantId')) {
                DB::statement('ALTER TABLE `orders` CHANGE `restaurantId` `restaurant_id` BIGINT UNSIGNED NOT NULL');
            }

            if (!Schema::hasColumn('orders', 'order_number') && Schema::hasColumn('orders', 'orderNumber')) {
                DB::statement('ALTER TABLE `orders` CHANGE `orderNumber` `order_number` VARCHAR(255) NOT NULL');
            }

            if (!Schema::hasColumn('orders', 'customer_name') && Schema::hasColumn('orders', 'customerName')) {
                DB::statement('ALTER TABLE `orders` CHANGE `customerName` `customer_name` VARCHAR(255) NULL');
            }

            if (!Schema::hasColumn('orders', 'customer_phone') && Schema::hasColumn('orders', 'customerPhone')) {
                DB::statement('ALTER TABLE `orders` CHANGE `customerPhone` `customer_phone` VARCHAR(255) NULL');
            }

            if (!Schema::hasColumn('orders', 'customer_address') && Schema::hasColumn('orders', 'customerAddress')) {
                DB::statement('ALTER TABLE `orders` CHANGE `customerAddress` `customer_address` TEXT NULL');
            }

            if (!Schema::hasColumn('orders', 'delivery_type') && Schema::hasColumn('orders', 'deliveryType')) {
                DB::statement("ALTER TABLE `orders` CHANGE `deliveryType` `delivery_type` ENUM('table','pickup','delivery') NOT NULL DEFAULT 'table'");
            }

            if (!Schema::hasColumn('orders', 'payment_method') && Schema::hasColumn('orders', 'paymentMethod')) {
                DB::statement("ALTER TABLE `orders` CHANGE `paymentMethod` `payment_method` ENUM('cash','whish_money','card') NOT NULL DEFAULT 'cash'");
            }

            if (!Schema::hasColumn('orders', 'payment_status') && Schema::hasColumn('orders', 'paymentStatus')) {
                DB::statement("ALTER TABLE `orders` CHANGE `paymentStatus` `payment_status` ENUM('unpaid','pending','paid','failed') NOT NULL DEFAULT 'unpaid'");
            }

            if (!Schema::hasColumn('orders', 'table_number') && Schema::hasColumn('orders', 'tableNumber')) {
                DB::statement('ALTER TABLE `orders` CHANGE `tableNumber` `table_number` VARCHAR(255) NULL');
            }

            if (!Schema::hasColumn('orders', 'delivery_fee') && Schema::hasColumn('orders', 'deliveryFee')) {
                DB::statement('ALTER TABLE `orders` CHANGE `deliveryFee` `delivery_fee` DECIMAL(10,2) NOT NULL DEFAULT 0');
            }

            if (!Schema::hasColumn('orders', 'placed_at') && Schema::hasColumn('orders', 'placedAt')) {
                DB::statement('ALTER TABLE `orders` CHANGE `placedAt` `placed_at` TIMESTAMP NULL');
            }
        }

        if (Schema::hasTable('order_items')) {
            if (!Schema::hasColumn('order_items', 'order_id') && Schema::hasColumn('order_items', 'orderId')) {
                DB::statement('ALTER TABLE `order_items` CHANGE `orderId` `order_id` BIGINT UNSIGNED NOT NULL');
            }

            if (!Schema::hasColumn('order_items', 'item_name') && Schema::hasColumn('order_items', 'itemName')) {
                DB::statement('ALTER TABLE `order_items` CHANGE `itemName` `item_name` VARCHAR(255) NOT NULL');
            }

            if (!Schema::hasColumn('order_items', 'unit_price') && Schema::hasColumn('order_items', 'unitPrice')) {
                DB::statement('ALTER TABLE `order_items` CHANGE `unitPrice` `unit_price` DECIMAL(10,2) NOT NULL DEFAULT 0');
            }

            if (!Schema::hasColumn('order_items', 'total_price') && Schema::hasColumn('order_items', 'totalPrice')) {
                DB::statement('ALTER TABLE `order_items` CHANGE `totalPrice` `total_price` DECIMAL(10,2) NOT NULL DEFAULT 0');
            }
        }
    }

    public function down(): void
    {
        // Intentionally left empty to avoid destructive rollback on live data.
    }
};