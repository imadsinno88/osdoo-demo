<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class RenderDemoSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            PlatformAdminSeeder::class,
            DemoPlansSeeder::class,
            DemoRestaurantSeeder::class,
            DemoMarketplaceSeeder::class,
            DemoShowcaseSeeder::class,
        ]);
    }
}