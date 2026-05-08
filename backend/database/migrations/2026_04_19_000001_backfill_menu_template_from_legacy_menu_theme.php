<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const MENU_TEMPLATES = [
        'modern',
        'minimal',
        'cards',
        'compact',
        'bold',
        'elegant',
        'dark_premium',
        'fast_food',
        'cafe',
        'brand_story',
        'mado',
    ];

    public function up(): void
    {
        if (
            !Schema::hasTable('restaurants') ||
            !Schema::hasColumn('restaurants', 'menu_template') ||
            !Schema::hasColumn('restaurants', 'menu_theme')
        ) {
            return;
        }

        $validTemplates = array_map(fn ($template) => strtolower($template), self::MENU_TEMPLATES);

        DB::table('restaurants')
            ->select(['id', 'menu_template', 'menu_theme'])
            ->orderBy('id')
            ->chunkById(100, function ($restaurants) use ($validTemplates) {
                foreach ($restaurants as $restaurant) {
                    $template = strtolower(trim((string) $restaurant->menu_template));
                    $legacyTheme = strtolower(trim((string) $restaurant->menu_theme));

                    if (!in_array($legacyTheme, $validTemplates, true)) {
                        continue;
                    }

                    $templateNeedsBackfill =
                        $template === '' ||
                        !in_array($template, $validTemplates, true) ||
                        ($template === 'modern' && $legacyTheme !== 'modern');

                    if (!$templateNeedsBackfill) {
                        continue;
                    }

                    DB::table('restaurants')
                        ->where('id', $restaurant->id)
                        ->update(['menu_template' => $legacyTheme]);
                }
            });

        Schema::table('restaurants', function ($table) {
            if (Schema::hasColumn('restaurants', 'menu_theme')) {
                $table->dropColumn('menu_theme');
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('restaurants') || Schema::hasColumn('restaurants', 'menu_theme')) {
            return;
        }

        Schema::table('restaurants', function ($table) {
            $table->string('menu_theme')->default('modern');
        });
    }
};
