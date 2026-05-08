<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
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
