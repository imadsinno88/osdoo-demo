<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('restaurants')) {
            return;
        }

        if (! Schema::hasColumn('restaurants', 'approval_status')) {
            Schema::table('restaurants', function (Blueprint $table) {
                $table->string('approval_status', 32)->default('pending');
            });
        }

        if (Schema::hasColumn('restaurants', 'approval_status')) {
            // Existing tenants stay live; new rows default to pending in code/DB.
            DB::table('restaurants')->update(['approval_status' => 'approved']);
        }
    }

    public function down(): void
    {
        if (! Schema::hasTable('restaurants')) {
            return;
        }

        if (Schema::hasColumn('restaurants', 'approval_status')) {
            Schema::table('restaurants', function (Blueprint $table) {
                $table->dropColumn('approval_status');
            });
        }
    }
};
