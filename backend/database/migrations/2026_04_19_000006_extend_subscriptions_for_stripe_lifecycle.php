<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('subscriptions')) {
            return;
        }

        Schema::table('subscriptions', function (Blueprint $table) {
            if (!Schema::hasColumn('subscriptions', 'auto_renew')) {
                $table->boolean('auto_renew')->default(false)->after('status');
            }

            if (!Schema::hasColumn('subscriptions', 'payment_provider')) {
                $table->string('payment_provider', 32)->nullable()->after('auto_renew');
            }

            if (!Schema::hasColumn('subscriptions', 'payment_status')) {
                $table->string('payment_status', 32)->nullable()->after('payment_provider');
            }

            if (!Schema::hasColumn('subscriptions', 'reminder_before_days')) {
                $table->unsignedInteger('reminder_before_days')->default(3)->after('payment_status');
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('subscriptions')) {
            return;
        }

        Schema::table('subscriptions', function (Blueprint $table) {
            foreach ([
                'reminder_before_days',
                'payment_status',
                'payment_provider',
                'auto_renew',
            ] as $column) {
                if (Schema::hasColumn('subscriptions', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
