<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Promo Codes — additive foundation.
 *
 * Creates a dedicated `promo_codes` table scoped by `restaurant_id`
 * so each restaurant can manage its own promo catalogue without any
 * cross-tenant leakage. The table is intentionally decoupled from
 * `orders` in this first iteration:
 *
 *   - No FK pointing from orders → promo_codes.
 *   - No mutation of the order flow.
 *   - The grocery checkout page applies a promo purely to display
 *     the discount preview. Consumption tracking (incrementing
 *     `used_count`) is NOT handled here and can be wired in a later
 *     phase that owns the order-placement side effect.
 *
 * Idempotent — guarded with `Schema::hasTable` so re-running is
 * always safe.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('promo_codes')) {
            return;
        }

        Schema::create('promo_codes', function (Blueprint $table) {
            $table->id();

            $table->foreignId('restaurant_id')
                ->constrained('restaurants')
                ->cascadeOnDelete();

            // Uppercase display code; lookup is always done after
            // normalising (trim + upper) on the app side.
            $table->string('code', 64);

            // Discount configuration.
            // - type:  'percent' -> value is a 0-100 percentage
            //          'fixed'   -> value is an absolute currency amount
            // - value: non-negative decimal; max 18,2 for safety
            $table->string('type', 16)->default('percent');
            $table->decimal('value', 18, 2)->default(0);

            // Gating rules (all optional).
            $table->decimal('min_order', 18, 2)->nullable();
            $table->decimal('max_discount', 18, 2)->nullable();
            $table->timestamp('expires_at')->nullable();

            // Usage limits.
            $table->unsignedInteger('usage_limit')->nullable();
            $table->unsignedInteger('used_count')->default(0);

            $table->boolean('is_active')->default(true);

            $table->timestamps();

            $table->unique(['restaurant_id', 'code']);
            $table->index(['restaurant_id', 'is_active']);
            $table->index('expires_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('promo_codes');
    }
};
