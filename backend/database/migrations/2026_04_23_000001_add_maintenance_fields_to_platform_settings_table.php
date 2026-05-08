<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('platform_settings')) {
            return;
        }

        Schema::table('platform_settings', function (Blueprint $table) {
            if (!Schema::hasColumn('platform_settings', 'maintenance_enabled')) {
                $table->boolean('maintenance_enabled')->default(false);
            }
            if (!Schema::hasColumn('platform_settings', 'maintenance_title')) {
                $table->string('maintenance_title', 255)->nullable();
            }
            if (!Schema::hasColumn('platform_settings', 'maintenance_message')) {
                $table->text('maintenance_message')->nullable();
            }
            if (!Schema::hasColumn('platform_settings', 'maintenance_support_text')) {
                $table->string('maintenance_support_text', 500)->nullable();
            }
            if (!Schema::hasColumn('platform_settings', 'maintenance_allow_admin_access')) {
                $table->boolean('maintenance_allow_admin_access')->default(true);
            }
            if (!Schema::hasColumn('platform_settings', 'maintenance_allow_owner_access')) {
                $table->boolean('maintenance_allow_owner_access')->default(false);
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('platform_settings')) {
            return;
        }

        Schema::table('platform_settings', function (Blueprint $table) {
            foreach ([
                'maintenance_allow_owner_access',
                'maintenance_allow_admin_access',
                'maintenance_support_text',
                'maintenance_message',
                'maintenance_title',
                'maintenance_enabled',
            ] as $column) {
                if (Schema::hasColumn('platform_settings', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
