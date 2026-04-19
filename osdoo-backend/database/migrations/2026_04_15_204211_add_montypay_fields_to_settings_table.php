<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            if (!Schema::hasColumn('settings', 'montypay_enabled')) {
                $table->boolean('montypay_enabled')->default(false)->after('whish_money');
            }

            if (!Schema::hasColumn('settings', 'montypay_merchant_id')) {
                $table->string('montypay_merchant_id')->nullable()->after('montypay_enabled');
            }

            if (!Schema::hasColumn('settings', 'montypay_api_key')) {
                $table->text('montypay_api_key')->nullable()->after('montypay_merchant_id');
            }

            if (!Schema::hasColumn('settings', 'montypay_webhook_secret')) {
                $table->text('montypay_webhook_secret')->nullable()->after('montypay_api_key');
            }
        });
    }

    public function down(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $columns = [
                'montypay_enabled',
                'montypay_merchant_id',
                'montypay_api_key',
                'montypay_webhook_secret',
            ];

            foreach ($columns as $column) {
                if (Schema::hasColumn('settings', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};