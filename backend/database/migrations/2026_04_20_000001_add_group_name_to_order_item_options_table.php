<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasTable('order_item_options')) {
            return;
        }

        Schema::table('order_item_options', function (Blueprint $table) {
            if (!Schema::hasColumn('order_item_options', 'group_name')) {
                $table->string('group_name')->nullable()->after('option_name');
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('order_item_options')) {
            return;
        }

        Schema::table('order_item_options', function (Blueprint $table) {
            if (Schema::hasColumn('order_item_options', 'group_name')) {
                $table->dropColumn('group_name');
            }
        });
    }
};
