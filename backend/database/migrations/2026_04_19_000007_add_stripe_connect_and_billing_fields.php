<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('restaurants')) {
            Schema::table('restaurants', function (Blueprint $table) {
                if (!Schema::hasColumn('restaurants', 'stripe_account_id')) {
                    $table->string('stripe_account_id')->nullable()->after('plan');
                }

                if (!Schema::hasColumn('restaurants', 'stripe_charges_enabled')) {
                    $table->boolean('stripe_charges_enabled')->default(false)->after('stripe_account_id');
                }

                if (!Schema::hasColumn('restaurants', 'stripe_details_submitted')) {
                    $table->boolean('stripe_details_submitted')->default(false)->after('stripe_charges_enabled');
                }
            });
        }

        if (Schema::hasTable('subscriptions')) {
            Schema::table('subscriptions', function (Blueprint $table) {
                if (!Schema::hasColumn('subscriptions', 'stripe_customer_id')) {
                    $table->string('stripe_customer_id')->nullable()->after('reminder_before_days');
                }

                if (!Schema::hasColumn('subscriptions', 'stripe_subscription_id')) {
                    $table->string('stripe_subscription_id')->nullable()->after('stripe_customer_id');
                }

                if (!Schema::hasColumn('subscriptions', 'stripe_latest_invoice_id')) {
                    $table->string('stripe_latest_invoice_id')->nullable()->after('stripe_subscription_id');
                }
            });
        }

        if (Schema::hasTable('platform_settings')) {
            Schema::table('platform_settings', function (Blueprint $table) {
                if (!Schema::hasColumn('platform_settings', 'show_public_restaurants_stats')) {
                    $table->boolean('show_public_restaurants_stats')->default(true)->after('show_admin_restaurants_verified');
                }

                if (!Schema::hasColumn('platform_settings', 'stripe_publishable_key')) {
                    $table->string('stripe_publishable_key')->nullable()->after('show_public_restaurants_stats');
                }

                if (!Schema::hasColumn('platform_settings', 'stripe_secret_key')) {
                    $table->text('stripe_secret_key')->nullable()->after('stripe_publishable_key');
                }

                if (!Schema::hasColumn('platform_settings', 'stripe_webhook_secret')) {
                    $table->text('stripe_webhook_secret')->nullable()->after('stripe_secret_key');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('platform_settings')) {
            Schema::table('platform_settings', function (Blueprint $table) {
                foreach ([
                    'stripe_webhook_secret',
                    'stripe_secret_key',
                    'stripe_publishable_key',
                    'show_public_restaurants_stats',
                ] as $column) {
                    if (Schema::hasColumn('platform_settings', $column)) {
                        $table->dropColumn($column);
                    }
                }
            });
        }

        if (Schema::hasTable('subscriptions')) {
            Schema::table('subscriptions', function (Blueprint $table) {
                foreach ([
                    'stripe_latest_invoice_id',
                    'stripe_subscription_id',
                    'stripe_customer_id',
                ] as $column) {
                    if (Schema::hasColumn('subscriptions', $column)) {
                        $table->dropColumn($column);
                    }
                }
            });
        }

        if (Schema::hasTable('restaurants')) {
            Schema::table('restaurants', function (Blueprint $table) {
                foreach ([
                    'stripe_details_submitted',
                    'stripe_charges_enabled',
                    'stripe_account_id',
                ] as $column) {
                    if (Schema::hasColumn('restaurants', $column)) {
                        $table->dropColumn($column);
                    }
                }
            });
        }
    }
};
