<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Item;
use App\Models\PaymentMethod;
use App\Models\Restaurant;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $owner = User::updateOrCreate(
            ['email' => 'owner@osdoo.test'],
            [
                'name' => 'Osdoo Owner',
                'password' => Hash::make('Owner123!'),
                'role' => 'owner',
                'restaurant_id' => null,
            ]
        );

        $restaurant = Restaurant::updateOrCreate(
            ['slug' => 'osdoo-demo'],
            [
                'name' => 'Osdoo Demo Restaurant',
                'is_active' => true,
            ]
        );

        $owner->update([
            'restaurant_id' => $restaurant->id,
        ]);

        Setting::updateOrCreate(
            ['restaurant_id' => $restaurant->id],
            [
                'name' => 'Osdoo Demo Restaurant',
                'email' => 'owner@osdoo.test',
                'phone' => '03123456',
                'address' => 'Beirut, Lebanon',
                'brand_name' => 'Osdoo Demo',
                'description' => 'Demo restaurant for local development',
                'primary_color' => '#14B8A6',
                'secondary_color' => '#0F172A',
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
                'montypay_merchant_id' => null,
                'montypay_api_key' => null,
                'montypay_webhook_secret' => null,
                'card_ready' => false,
            ]
        );

        PaymentMethod::updateOrCreate(
            [
                'restaurant_id' => $restaurant->id,
                'type' => 'cod',
            ],
            [
                'name' => 'Cash',
                'is_active' => true,
                'instructions' => 'Pay on delivery or pickup.',
                'payment_link' => null,
            ]
        );

        PaymentMethod::updateOrCreate(
            [
                'restaurant_id' => $restaurant->id,
                'type' => 'whish_money',
            ],
            [
                'name' => 'Whish Money',
                'is_active' => true,
                'phone' => '03123456',
                'account_name' => 'Osdoo Demo',
                'account_number' => 'WHISH-DEMO-001',
                'instructions' => 'Send via Whish Money then upload proof later.',
                'payment_link' => null,
            ]
        );

        PaymentMethod::updateOrCreate(
            [
                'restaurant_id' => $restaurant->id,
                'type' => 'card',
            ],
            [
                'name' => 'MontyPay',
                'is_active' => false,
                'instructions' => 'Card payment will be enabled after real merchant setup.',
                'payment_link' => null,
            ]
        );

        $burgers = Category::updateOrCreate(
            [
                'restaurant_id' => $restaurant->id,
                'name' => 'Burgers',
            ],
            [
                'is_active' => true,
            ]
        );

        $drinks = Category::updateOrCreate(
            [
                'restaurant_id' => $restaurant->id,
                'name' => 'Drinks',
            ],
            [
                'is_active' => true,
            ]
        );

        Item::updateOrCreate(
            [
                'restaurant_id' => $restaurant->id,
                'category_id' => $burgers->id,
                'name' => 'Classic Burger',
            ],
            [
                'description' => 'Juicy grilled burger with lettuce and sauce.',
                'price' => 8.99,
                'image' => null,
                'is_available' => true,
            ]
        );

        Item::updateOrCreate(
            [
                'restaurant_id' => $restaurant->id,
                'category_id' => $burgers->id,
                'name' => 'Cheese Burger',
            ],
            [
                'description' => 'Classic burger with melted cheese.',
                'price' => 9.99,
                'image' => null,
                'is_available' => true,
            ]
        );

        Item::updateOrCreate(
            [
                'restaurant_id' => $restaurant->id,
                'category_id' => $drinks->id,
                'name' => 'Cola',
            ],
            [
                'description' => 'Cold soft drink.',
                'price' => 1.99,
                'image' => null,
                'is_available' => true,
            ]
        );

        Item::updateOrCreate(
            [
                'restaurant_id' => $restaurant->id,
                'category_id' => $drinks->id,
                'name' => 'Water',
            ],
            [
                'description' => 'Still water bottle.',
                'price' => 0.99,
                'image' => null,
                'is_available' => true,
            ]
        );
    }
}