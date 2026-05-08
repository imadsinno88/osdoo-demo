<?php

namespace Database\Seeders;

use App\Models\Plan;
use Illuminate\Database\Seeder;

class DemoPlansSeeder extends Seeder
{
    public function run(): void
    {
        $plans = [
            [
                'name' => 'Starter',
                'price' => 0,
                'duration_days' => 30,
                'features' => [
                    'analytics' => false,
                    'pdf_export' => false,
                    'campaigns' => false,
                    'pos' => false,
                    'stories' => false,
                    'customers_export' => false,
                    'smart_ranking' => false,
                    'max_items' => 20,
                    'max_categories' => 5,
                    'max_marketplace_categories' => 3,
                    'max_store_banners' => 1,
                    'max_store_sections' => 2,
                    'max_marketplace_promotions' => 1,
                ],
                'is_active' => true,
            ],
            [
                'name' => 'Restaurant Pro',
                'price' => 49,
                'duration_days' => 30,
                'features' => [
                    'analytics' => true,
                    'pdf_export' => true,
                    'campaigns' => true,
                    'pos' => true,
                    'stories' => true,
                    'customers_export' => true,
                    'smart_ranking' => true,
                    'max_items' => 0,
                    'max_categories' => 0,
                    'max_marketplace_categories' => 0,
                    'max_store_banners' => 0,
                    'max_store_sections' => 0,
                    'max_marketplace_promotions' => 0,
                ],
                'is_active' => true,
            ],
            [
                'name' => 'Marketplace Pro',
                'price' => 79,
                'duration_days' => 30,
                'features' => [
                    'analytics' => true,
                    'pdf_export' => true,
                    'campaigns' => true,
                    'pos' => true,
                    'stories' => true,
                    'customers_export' => true,
                    'smart_ranking' => true,
                    'max_items' => 0,
                    'max_categories' => 0,
                    'max_marketplace_categories' => 0,
                    'max_store_banners' => 0,
                    'max_store_sections' => 0,
                    'max_marketplace_promotions' => 0,
                ],
                'is_active' => true,
            ],
        ];

        foreach ($plans as $plan) {
            Plan::query()->updateOrCreate(
                ['name' => $plan['name']],
                $plan
            );
        }
    }
}
