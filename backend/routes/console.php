<?php

use App\Support\PublicMediaStorage;
use Database\Seeders\DemoMarketplaceSeeder;
use Database\Seeders\DemoPlansSeeder;
use Database\Seeders\DemoRestaurantSeeder;
use Database\Seeders\DemoShowcaseSeeder;
use Database\Seeders\PlatformAdminSeeder;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('media:verify-public-storage {value? : Optional stored media value such as /storage/platform/logo.png}', function (?string $value = null) {
    $status = app(PublicMediaStorage::class)->verify($value);

    $this->info('Public storage status');
    $this->table(
        ['key', 'value'],
        collect($status)->map(fn ($entry, $key) => [
            'key' => (string) $key,
            'value' => is_bool($entry)
                ? ($entry ? 'true' : 'false')
                : (is_string($entry) || is_numeric($entry) || $entry === null ? (string) ($entry ?? 'null') : json_encode($entry)),
        ])->values()->all()
    );
})->purpose('Verify Laravel public media storage reachability and fallback mirroring');

Artisan::command('demo:reset', function () {
    $this->info('Refreshing OSDOO public demo data...');

    $seeders = [
        PlatformAdminSeeder::class,
        DemoPlansSeeder::class,
        DemoRestaurantSeeder::class,
        DemoMarketplaceSeeder::class,
        DemoShowcaseSeeder::class,
    ];

    foreach ($seeders as $seeder) {
        $this->call('db:seed', [
            '--class' => $seeder,
            '--force' => true,
        ]);
    }

    $this->info('Demo data refreshed.');
    $this->table(
        ['Role', 'Email', 'Password'],
        [
            ['Admin', 'admin@osdoo.demo', 'Demo1234!'],
            ['Restaurant Owner', 'owner@osdoo.demo', 'Demo1234!'],
            ['Grocery Owner', 'grocery@osdoo.demo', 'Demo1234!'],
            ['Driver', 'driver@osdoo.demo', 'Demo1234!'],
        ]
    );
})->purpose('Restore the public OSDOO demo users, businesses, marketplace content, and sample activity');
