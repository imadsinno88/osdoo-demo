<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;

class PlatformAdminSeeder extends Seeder
{
    public function run(): void
    {
        $payload = [
            'name' => 'OSDOO Demo Admin',
            'password' => Hash::make('Demo1234!'),
            'role' => 'admin',
            'restaurant_id' => null,
        ];

        if (Schema::hasColumn('users', 'phone')) {
            $payload['phone'] = '03000000';
        }

        User::query()->updateOrCreate(
            ['email' => 'admin@osdoo.demo'],
            $payload
        );
    }
}
