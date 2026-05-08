<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('settings')) {
            Schema::table('settings', function (Blueprint $table) {
                if (! Schema::hasColumn('settings', 'enable_vat')) {
                    $table->boolean('enable_vat')->default(false)->after('enable_map_picker');
                }
                if (! Schema::hasColumn('settings', 'vat_percentage')) {
                    $table->decimal('vat_percentage', 6, 4)->default(0)->after('enable_vat');
                }
                if (! Schema::hasColumn('settings', 'vat_label')) {
                    $table->string('vat_label', 120)->nullable()->after('vat_percentage');
                }
                if (! Schema::hasColumn('settings', 'vat_included_in_prices')) {
                    $table->boolean('vat_included_in_prices')->default(false)->after('vat_label');
                }
            });
        }

        if (Schema::hasTable('orders')) {
            Schema::table('orders', function (Blueprint $table) {
                if (! Schema::hasColumn('orders', 'vat_enabled')) {
                    $table->boolean('vat_enabled')->default(false)->after('delivery_fee');
                }
                if (! Schema::hasColumn('orders', 'vat_label')) {
                    $table->string('vat_label', 120)->nullable()->after('vat_enabled');
                }
                if (! Schema::hasColumn('orders', 'vat_percentage')) {
                    $table->decimal('vat_percentage', 6, 4)->default(0)->after('vat_label');
                }
                if (! Schema::hasColumn('orders', 'vat_amount')) {
                    $table->decimal('vat_amount', 12, 2)->default(0)->after('vat_percentage');
                }
                if (! Schema::hasColumn('orders', 'subtotal_before_vat')) {
                    $table->decimal('subtotal_before_vat', 12, 2)->nullable()->after('vat_amount');
                }
                if (! Schema::hasColumn('orders', 'total_before_vat')) {
                    $table->decimal('total_before_vat', 12, 2)->nullable()->after('subtotal_before_vat');
                }
                if (! Schema::hasColumn('orders', 'vat_included_in_prices')) {
                    $table->boolean('vat_included_in_prices')->default(false)->after('total_before_vat');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('orders')) {
            Schema::table('orders', function (Blueprint $table) {
                foreach ([
                    'vat_enabled',
                    'vat_label',
                    'vat_percentage',
                    'vat_amount',
                    'subtotal_before_vat',
                    'total_before_vat',
                    'vat_included_in_prices',
                ] as $column) {
                    if (Schema::hasColumn('orders', $column)) {
                        $table->dropColumn($column);
                    }
                }
            });
        }

        if (Schema::hasTable('settings')) {
            Schema::table('settings', function (Blueprint $table) {
                foreach ([
                    'enable_vat',
                    'vat_percentage',
                    'vat_label',
                    'vat_included_in_prices',
                ] as $column) {
                    if (Schema::hasColumn('settings', $column)) {
                        $table->dropColumn($column);
                    }
                }
            });
        }
    }
};

