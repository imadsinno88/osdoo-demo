<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Item;
use App\Models\PaymentMethod;
use App\Models\Plan;
use App\Models\Restaurant;
use App\Models\RestaurantTable;
use App\Models\Story;
use App\Models\Subscription;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;

class DemoRestaurantSeeder extends Seeder
{
    public function run(): void
    {
        $restaurant = Restaurant::query()->updateOrCreate(
            ['slug' => 'osdoo-demo'],
            $this->restaurantAttributes()
        );

        $ownerPayload = [
            'name' => 'Cedar Table Owner',
            'password' => Hash::make('Demo1234!'),
            'role' => 'owner',
            'restaurant_id' => $restaurant->id,
        ];

        if (Schema::hasColumn('users', 'phone')) {
            $ownerPayload['phone'] = '03123456';
        }

        User::query()->updateOrCreate(
            ['email' => 'owner@osdoo.demo'],
            $ownerPayload
        );

        $this->upsertSettings($restaurant->id, [
            'restaurant_name' => 'Cedar Table',
            'name' => 'Cedar Table',
            'email' => 'owner@osdoo.demo',
            'phone' => '03123456',
            'address' => 'Gemmayze, Beirut',
            'brand_name' => 'Cedar Table',
            'description' => 'A modern Lebanese kitchen demo with QR ordering, delivery, pickup, POS, and live order tracking.',
            'primary_color' => '#0f766e',
            'secondary_color' => '#111827',
            'logo_url' => '/storage/demo/stores/osdoo-bites-logo.svg',
            'accepts_orders' => true,
            'enable_table_order' => true,
            'enable_pickup' => true,
            'enable_delivery' => true,
            'use_schedule' => false,
            'min_order' => 0,
            'delivery_fee' => 2,
            'delivery_time' => 30,
            'cash' => true,
            'whish_money' => true,
            'monty_pay' => false,
            'montypay_enabled' => false,
            'card_ready' => false,
        ]);

        $this->seedPaymentMethods($restaurant->id);
        $this->seedTables($restaurant->id);

        $signature = Category::query()->updateOrCreate(
            ['restaurant_id' => $restaurant->id, 'name' => 'Signature Plates'],
            ['image' => '/storage/demo/categories/fresh-meat.svg', 'is_active' => true]
        );

        $bowls = Category::query()->updateOrCreate(
            ['restaurant_id' => $restaurant->id, 'name' => 'Bowls & Salads'],
            ['image' => '/storage/demo/categories/fruits-vegetables.svg', 'is_active' => true]
        );

        $drinks = Category::query()->updateOrCreate(
            ['restaurant_id' => $restaurant->id, 'name' => 'Fresh Drinks'],
            ['image' => '/storage/demo/categories/grocery.svg', 'is_active' => true]
        );

        $items = [
            [
                'category_id' => $signature->id,
                'name' => 'Charcoal Tawouk Plate',
                'description' => 'Marinated chicken skewers with toum, pickles, fries, and warm pita.',
                'price' => 10.50,
                'image' => '/storage/demo/categories/fresh-meat.svg',
            ],
            [
                'category_id' => $signature->id,
                'name' => 'Beef Kafta Skillet',
                'description' => 'Juicy kafta with roasted tomato, onion sumac salad, and tahini.',
                'price' => 12.75,
                'image' => '/storage/demo/categories/fresh-meat.svg',
            ],
            [
                'category_id' => $bowls->id,
                'name' => 'Halloumi Garden Bowl',
                'description' => 'Grilled halloumi, greens, tomato, cucumber, olives, and lemon herb dressing.',
                'price' => 9.25,
                'image' => '/storage/demo/categories/fruits-vegetables.svg',
            ],
            [
                'category_id' => $drinks->id,
                'name' => 'Mint Lemonade',
                'description' => 'Fresh lemon, mint, crushed ice, and a light cane sugar finish.',
                'price' => 3.25,
                'image' => '/storage/demo/categories/grocery.svg',
            ],
            [
                'category_id' => $drinks->id,
                'name' => 'Rose Iced Tea',
                'description' => 'House-brewed black tea with rose water and citrus.',
                'price' => 3.75,
                'image' => '/storage/demo/categories/grocery.svg',
            ],
        ];

        foreach ($items as $item) {
            Item::query()->updateOrCreate(
                [
                    'restaurant_id' => $restaurant->id,
                    'name' => $item['name'],
                ],
                array_merge($item, [
                    'restaurant_id' => $restaurant->id,
                    'item_kind' => 'food',
                    'is_available' => true,
                    'orders_count' => 12,
                    'views_count' => 64,
                    'last_ordered_at' => now()->subHours(6),
                ])
            );
        }

        $this->seedStories($restaurant->id);

        $plan = Plan::query()->where('name', 'Restaurant Pro')->first();
        if ($plan) {
            Subscription::query()->updateOrCreate(
                [
                    'restaurant_id' => $restaurant->id,
                    'plan_id' => $plan->id,
                ],
                [
                    'start_date' => Carbon::now()->subDays(3),
                    'end_date' => Carbon::now()->addDays(27),
                    'status' => 'active',
                    'auto_renew' => false,
                    'payment_provider' => 'manual',
                    'payment_status' => 'paid',
                    'reminder_before_days' => 3,
                ]
            );
        }
    }

    private function restaurantAttributes(): array
    {
        $attributes = [
            'name' => 'Cedar Table',
            'email' => 'owner@osdoo.demo',
            'phone' => '03123456',
            'is_active' => true,
        ];

        if (Schema::hasColumn('restaurants', 'business_mode')) {
            $attributes['business_mode'] = 'restaurant';
        }
        if (Schema::hasColumn('restaurants', 'cover_image')) {
            $attributes['cover_image'] = '/storage/demo/stores/osdoo-bites-cover.svg';
        }
        if (Schema::hasColumn('restaurants', 'is_verified')) {
            $attributes['is_verified'] = true;
        }
        if (Schema::hasColumn('restaurants', 'approval_status')) {
            $attributes['approval_status'] = 'approved';
        }
        if (Schema::hasColumn('restaurants', 'is_featured')) {
            $attributes['is_featured'] = true;
        }
        if (Schema::hasColumn('restaurants', 'listing_priority')) {
            $attributes['listing_priority'] = 20;
        }
        if (Schema::hasColumn('restaurants', 'price_level')) {
            $attributes['price_level'] = 2;
        }

        return $attributes;
    }

    private function seedTables(int $restaurantId): void
    {
        foreach (['T1 Window', 'T2 Patio', 'T3 Family', 'T4 Bar'] as $index => $label) {
            RestaurantTable::query()->updateOrCreate(
                ['restaurant_id' => $restaurantId, 'label' => $label],
                [
                    'status' => $index === 1 ? 'occupied' : 'available',
                    'sort_order' => ($index + 1) * 10,
                ]
            );
        }
    }

    private function seedStories(int $restaurantId): void
    {
        $stories = [
            ['caption' => 'Lunch rush: tawouk plates moving from grill to table.', 'image' => '/storage/demo/stories/cedar-grill.svg', 'sort_order' => 10],
            ['caption' => 'Fresh mint lemonade prepped for the afternoon wave.', 'image' => '/storage/demo/stories/cedar-drinks.svg', 'sort_order' => 20],
        ];

        foreach ($stories as $story) {
            Story::query()->updateOrCreate(
                ['restaurant_id' => $restaurantId, 'caption' => $story['caption']],
                [
                    'image' => $story['image'],
                    'sort_order' => $story['sort_order'],
                    'is_active' => true,
                    'expires_at' => now()->addWeeks(2),
                ]
            );
        }
    }

    private function upsertSettings(int $restaurantId, array $values): void
    {
        $payload = ['restaurant_id' => $restaurantId];

        foreach ($values as $column => $value) {
            if (Schema::hasColumn('settings', $column)) {
                $payload[$column] = $value;
            }
        }

        $payload['updated_at'] = now();
        $payload['created_at'] = now();

        DB::table('settings')->updateOrInsert(
            ['restaurant_id' => $restaurantId],
            $payload
        );
    }

    private function seedPaymentMethods(int $restaurantId): void
    {
        PaymentMethod::query()->updateOrCreate(
            ['restaurant_id' => $restaurantId, 'type' => 'cod'],
            [
                'name' => 'Cash',
                'is_active' => true,
                'instructions' => 'Demo only: choose cash to complete the order without real payment.',
                'payment_link' => null,
            ]
        );

        PaymentMethod::query()->updateOrCreate(
            ['restaurant_id' => $restaurantId, 'type' => 'whish_money'],
            [
                'name' => 'Whish Money',
                'is_active' => true,
                'phone' => '03123456',
                'account_name' => 'Cedar Table Demo',
                'account_number' => 'WHISH-DEMO-001',
                'instructions' => 'Demo only: upload any safe image as proof. Do not send real money.',
                'payment_link' => null,
            ]
        );

        PaymentMethod::query()->updateOrCreate(
            ['restaurant_id' => $restaurantId, 'type' => 'card'],
            [
                'name' => 'Card',
                'is_active' => false,
                'instructions' => 'Card payments are disabled in this public demo. Use cash or demo proof upload.',
                'payment_link' => null,
            ]
        );
    }
}
