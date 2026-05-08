<?php

namespace Database\Seeders;

use App\Models\Brand;
use App\Models\Category;
use App\Models\Customer;
use App\Models\Item;
use App\Models\MarketplaceCategory;
use App\Models\Order;
use App\Models\PaymentMethod;
use App\Models\PaymentTransaction;
use App\Models\PlatformSetting;
use App\Models\Restaurant;
use App\Models\Review;
use App\Models\StoreBanner;
use App\Models\StoreSection;
use App\Models\Story;
use App\Models\Subscription;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class DemoShowcaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->seedLegacyDemoPasswords();
        $this->seedDriver();
        $this->seedMarketplaceTaxonomy();

        $restaurant = Restaurant::query()->where('slug', 'osdoo-demo')->first();
        $grocery = Restaurant::query()->where('slug', 'freshmart-demo')->first();
        $hybrid = $this->seedHybridBusiness();

        $businesses = collect([$restaurant, $grocery, $hybrid])->filter()->values();

        foreach ($businesses as $business) {
            $this->seedDemoCustomersAndOrders($business);
            $this->seedReviews($business);
        }

        $this->seedPlatformBranding($businesses);
    }

    private function seedLegacyDemoPasswords(): void
    {
        foreach ([
            'admin@osdoo.test' => 'admin@osdoo.demo',
            'owner@osdoo.test' => 'owner@osdoo.demo',
            'grocery@osdoo.test' => 'grocery@osdoo.demo',
        ] as $legacyEmail => $demoEmail) {
            $legacy = User::query()->where('email', $legacyEmail)->first();
            if (! $legacy || User::query()->where('email', $demoEmail)->exists()) {
                continue;
            }

            $legacy->update([
                'email' => $demoEmail,
                'password' => Hash::make('Demo1234!'),
            ]);
        }
    }

    private function seedDriver(): void
    {
        $restaurantId = Restaurant::query()->where('slug', 'osdoo-demo')->value('id')
            ?: Restaurant::query()->where('slug', 'freshmart-demo')->value('id');

        if (! $restaurantId) {
            return;
        }

        User::query()->updateOrCreate(
            ['email' => 'driver@osdoo.demo'],
            [
                'restaurant_id' => $restaurantId,
                'name' => 'Nour Demo Driver',
                'phone' => '03777888',
                'password' => Hash::make('Demo1234!'),
                'role' => 'driver',
                'is_active' => true,
                'is_available' => true,
                'current_lat' => 33.8928,
                'current_lng' => 35.5018,
            ]
        );
    }

    private function seedMarketplaceTaxonomy(): void
    {
        $definitions = [
            ['name' => 'Restaurants', 'slug' => 'restaurants', 'parent' => null, 'sort_order' => 5, 'image' => '/storage/demo/categories/restaurants.svg'],
            ['name' => 'Grocery', 'slug' => 'grocery', 'parent' => null, 'sort_order' => 10, 'image' => '/storage/demo/categories/grocery.svg'],
            ['name' => 'Pantry', 'slug' => 'pantry', 'parent' => 'grocery', 'sort_order' => 15, 'image' => '/storage/demo/categories/grocery.svg'],
            ['name' => 'Bakery', 'slug' => 'bakery', 'parent' => 'grocery', 'sort_order' => 18, 'image' => '/storage/demo/categories/bakery.svg'],
            ['name' => 'Ready to Eat', 'slug' => 'ready-to-eat', 'parent' => 'restaurants', 'sort_order' => 20, 'image' => '/storage/demo/categories/ready-to-eat.svg'],
        ];

        $resolved = MarketplaceCategory::query()->whereIn('slug', collect($definitions)->pluck('slug'))->get()->keyBy('slug');

        foreach ($definitions as $definition) {
            $parentId = $definition['parent'] ? ($resolved[$definition['parent']]->id ?? null) : null;
            $payload = [
                'restaurant_id' => null,
                'parent_id' => $parentId,
                'name' => $definition['name'],
                'sort_order' => $definition['sort_order'],
                'is_active' => true,
            ];

            if (Schema::hasColumn('marketplace_categories', 'is_global')) {
                $payload['is_global'] = true;
            }
            if (Schema::hasColumn('marketplace_categories', 'image_path')) {
                $payload['image_path'] = $definition['image'];
            }

            $resolved[$definition['slug']] = MarketplaceCategory::query()->updateOrCreate(
                ['slug' => $definition['slug']],
                $payload
            );
        }
    }

    private function seedHybridBusiness(): Restaurant
    {
        $restaurant = Restaurant::query()->updateOrCreate(
            ['slug' => 'market-kitchen-demo'],
            $this->restaurantPayload([
                'name' => 'Market Kitchen',
                'email' => 'kitchen@osdoo.demo',
                'phone' => '03444555',
                'business_mode' => 'hybrid',
                'store_type' => 'specialty_store',
                'cover_image' => '/storage/demo/stores/market-kitchen-cover.svg',
                'is_featured' => true,
                'is_sponsored' => false,
                'listing_priority' => 60,
                'marketplace_tags' => ['hybrid', 'prepared food', 'pantry', 'meal kits'],
                'discount_percent' => 15,
                'promo_label' => 'Lunch kits and pantry bundles',
                'has_free_delivery' => false,
                'price_level' => 3,
                'commission_percentage' => 10,
            ])
        );

        $this->upsertSettings($restaurant->id, [
            'restaurant_name' => 'Market Kitchen',
            'name' => 'Market Kitchen',
            'email' => 'kitchen@osdoo.demo',
            'phone' => '03444555',
            'address' => 'Mar Mikhael, Beirut',
            'brand_name' => 'Market Kitchen',
            'description' => 'A hybrid demo business combining prepared meals, pantry products, delivery, pickup, and POS.',
            'primary_color' => '#2563eb',
            'secondary_color' => '#111827',
            'logo' => '/storage/demo/stores/market-kitchen-logo.svg',
            'accepts_orders' => true,
            'enable_table_order' => true,
            'enable_pickup' => true,
            'enable_delivery' => true,
            'use_schedule' => false,
            'min_order' => 0,
            'delivery_fee' => 3.5,
            'delivery_time' => 28,
            'cash' => true,
            'whish_money' => true,
            'monty_pay' => false,
            'montypay_enabled' => false,
            'card_ready' => false,
        ]);

        $this->seedPaymentMethods($restaurant->id, 'Market Kitchen Demo', '03444555', 'WHISH-MKT-001');

        $readyToEat = MarketplaceCategory::query()->where('slug', 'ready-to-eat')->first();
        $pantry = MarketplaceCategory::query()->where('slug', 'pantry')->first();
        $bakery = MarketplaceCategory::query()->where('slug', 'bakery')->first();

        $categories = [
            'Prepared Meals' => ['/storage/demo/categories/ready-to-eat.svg', $readyToEat?->id],
            'Pantry Shelf' => ['/storage/demo/categories/grocery.svg', $pantry?->id],
            'Bakery' => ['/storage/demo/categories/bakery.svg', $bakery?->id],
        ];

        $resolvedCategories = [];
        foreach ($categories as $name => [$image, $marketplaceCategoryId]) {
            $resolvedCategories[$name] = Category::query()->updateOrCreate(
                ['restaurant_id' => $restaurant->id, 'name' => $name],
                ['image' => $image, 'is_active' => true]
            );
        }

        $brand = Brand::query()->updateOrCreate(
            ['restaurant_id' => $restaurant->id, 'slug' => 'market-kitchen'],
            ['name' => 'Market Kitchen', 'is_active' => true]
        );

        $items = [];
        foreach ([
            ['Chicken Rice Bowl', 'Prepared Meals', 'ready-to-eat', 'Herbed chicken, saffron rice, pickled cabbage, and yogurt sauce.', 11.50, 'food', 31, 144],
            ['Roasted Veggie Bowl', 'Prepared Meals', 'ready-to-eat', 'Seasonal vegetables, lentils, tahini, herbs, and toasted seeds.', 9.75, 'food', 19, 88],
            ['Artisan Sourdough', 'Bakery', 'bakery', 'Naturally leavened sourdough baked fresh for same-day delivery.', 5.20, 'retail', 14, 69],
            ['Weeknight Pasta Kit', 'Pantry Shelf', 'pantry', 'Pasta, tomato sugo, parmesan, basil oil, and simple prep card.', 13.90, 'retail', 22, 96],
            ['Cold Brew Bottle', 'Pantry Shelf', 'pantry', 'Smooth bottled cold brew for grab-and-go shoppers.', 4.10, 'retail', 16, 75],
        ] as $row) {
            [$name, $categoryName, $marketplaceSlug, $description, $price, $kind, $orders, $views] = $row;
            $category = $resolvedCategories[$categoryName];
            $marketplaceCategory = MarketplaceCategory::query()->where('slug', $marketplaceSlug)->first();

            $items[$name] = Item::query()->updateOrCreate(
                ['restaurant_id' => $restaurant->id, 'name' => $name],
                [
                    'category_id' => $category->id,
                    'brand_id' => $brand->id,
                    'marketplace_category_id' => $marketplaceCategory?->id,
                    'item_kind' => $kind,
                    'description' => $description,
                    'price' => $price,
                    'image' => $category->image,
                    'is_available' => true,
                    'orders_count' => $orders,
                    'views_count' => $views,
                    'last_ordered_at' => now()->subHours(3),
                ]
            );
        }

        $section = StoreSection::query()->updateOrCreate(
            ['restaurant_id' => $restaurant->id, 'title' => 'Ready for Tonight'],
            [
                'subtitle' => 'Prepared meals and pantry add-ons that show hybrid commerce in one storefront.',
                'type' => 'custom',
                'source_type' => 'manual',
                'marketplace_category_id' => null,
                'is_active' => true,
                'sort_order' => 10,
                'items_limit' => 12,
                'layout' => 'horizontal',
            ]
        );

        $section->manualItems()->sync([
            $items['Chicken Rice Bowl']->id => ['sort_order' => 10],
            $items['Weeknight Pasta Kit']->id => ['sort_order' => 20],
            $items['Artisan Sourdough']->id => ['sort_order' => 30],
            $items['Cold Brew Bottle']->id => ['sort_order' => 40],
        ]);

        StoreBanner::query()->updateOrCreate(
            ['restaurant_id' => $restaurant->id, 'title' => 'Hybrid Commerce Hero'],
            [
                'image_path' => '/storage/demo/banners/hybrid-hero.svg',
                'placement' => StoreBanner::PLACEMENT_HOMEPAGE_TOP,
                'store_section_id' => null,
                'link_type' => null,
                'link_value' => null,
                'is_active' => true,
                'sort_order' => 10,
                'starts_at' => now()->subDays(2),
                'ends_at' => now()->addMonths(2),
            ]
        );

        Story::query()->updateOrCreate(
            ['restaurant_id' => $restaurant->id, 'caption' => 'Hybrid demo: meals, pantry kits, and POS in one business.'],
            [
                'image' => '/storage/demo/stories/hybrid-counter.svg',
                'sort_order' => 10,
                'is_active' => true,
                'expires_at' => now()->addWeeks(2),
            ]
        );

        $plan = \App\Models\Plan::query()->where('name', 'Marketplace Pro')->first();
        if ($plan) {
            Subscription::query()->updateOrCreate(
                ['restaurant_id' => $restaurant->id, 'plan_id' => $plan->id],
                [
                    'start_date' => now()->subDays(4),
                    'end_date' => now()->addDays(26),
                    'status' => 'active',
                    'auto_renew' => false,
                    'payment_provider' => 'manual',
                    'payment_status' => 'paid',
                    'reminder_before_days' => 3,
                ]
            );
        }

        return $restaurant;
    }

    private function seedDemoCustomersAndOrders(Restaurant $restaurant): void
    {
        $rows = [
            ['Maya Haddad', '03111222', 'maya@example.demo', 'Achrafieh, Beirut', 'loyal', 2, 42.25],
            ['Karim Nassar', '03222333', 'karim@example.demo', 'Hamra, Beirut', 'office-lunch', 3, 76.80],
            ['Lea Mansour', '03333444', 'lea@example.demo', 'Mar Mikhael, Beirut', 'new', 1, 18.50],
        ];

        $customers = [];
        foreach ($rows as $row) {
            [$name, $phone, $email, $address, $tag, $totalOrders, $totalSpent] = $row;
            $customers[] = Customer::query()->updateOrCreate(
                ['restaurant_id' => $restaurant->id, 'phone' => $phone],
                [
                    'name' => $name,
                    'email' => $email,
                    'address' => $address,
                    'notes' => 'Seeded public demo customer.',
                    'tags' => [$tag],
                    'total_orders' => $totalOrders,
                    'total_spent' => $totalSpent,
                    'last_order_at' => now()->subHours($totalOrders * 4),
                    'is_guest' => false,
                    'accepts_marketing' => true,
                    'whatsapp_opt_in' => true,
                ]
            );
        }

        $items = Item::query()->where('restaurant_id', $restaurant->id)->where('is_available', true)->take(4)->get();
        if ($items->isEmpty()) {
            return;
        }

        foreach ([
            ['DEMO-'.$restaurant->id.'-1001', 'preparing', 'paid', 'delivery', 'cash', 0, $customers[0] ?? null],
            ['DEMO-'.$restaurant->id.'-1002', 'out_for_delivery', 'pending', 'delivery', 'whish_money', 1, $customers[1] ?? null],
            ['DEMO-'.$restaurant->id.'-1003', 'delivered', 'paid', 'pickup', 'cash', 2, $customers[2] ?? null],
        ] as $index => $row) {
            [$orderNumber, $status, $paymentStatus, $deliveryType, $paymentMethod, $offset, $customer] = $row;
            if (! $customer) {
                continue;
            }

            $subtotal = 0;
            $lineItems = $items->slice(0, min(2 + $offset, $items->count()))->values();
            foreach ($lineItems as $lineItem) {
                $subtotal += (float) $lineItem->price;
            }

            $deliveryFee = $deliveryType === 'delivery' ? 2.5 : 0;
            $total = $subtotal + $deliveryFee;

            $order = Order::query()->updateOrCreate(
                ['order_number' => $orderNumber],
                [
                    'restaurant_id' => $restaurant->id,
                    'customer_id' => $customer->id,
                    'order_access_token' => Str::random(40),
                    'customer_name' => $customer->name,
                    'customer_phone' => $customer->phone,
                    'customer_email' => $customer->email,
                    'customer_address' => $customer->address,
                    'delivery_address_line' => $customer->address,
                    'delivery_city' => 'Beirut',
                    'delivery_type' => $deliveryType,
                    'payment_method' => $paymentMethod,
                    'payment_status' => $paymentStatus,
                    'subtotal' => $subtotal,
                    'delivery_fee' => $deliveryFee,
                    'total' => $total,
                    'status' => $status,
                    'notes' => 'Seeded public demo order.',
                    'source' => $index === 2 ? 'pos' : 'public',
                    'assigned_driver_name' => 'Nour Demo Driver',
                    'assigned_driver_phone' => '03777888',
                    'assigned_driver_user_id' => User::query()->where('email', 'driver@osdoo.demo')->value('id'),
                    'driver_assignment_status' => $status === 'out_for_delivery' ? 'accepted' : null,
                    'delivered_at' => $status === 'delivered' ? now()->subHours(5) : null,
                    'created_at' => now()->subHours(18 - ($index * 5)),
                    'updated_at' => now()->subHours(2 - min($index, 1)),
                ]
            );

            $order->items()->delete();
            foreach ($lineItems as $lineItem) {
                $order->items()->create([
                    'item_name' => $lineItem->name,
                    'quantity' => 1,
                    'price' => $lineItem->price,
                    'unit_price' => $lineItem->price,
                    'total_price' => $lineItem->price,
                ]);
            }

            PaymentTransaction::query()->updateOrCreate(
                ['restaurant_id' => $restaurant->id, 'order_id' => $order->id, 'reference' => 'DEMO-PAY-'.$order->id],
                [
                    'payment_method' => $paymentMethod,
                    'provider' => 'demo',
                    'status' => $paymentStatus === 'paid' ? 'verified' : 'pending',
                    'amount' => $total,
                    'currency' => 'USD',
                    'payment_link' => null,
                    'proof_image' => $paymentMethod === 'whish_money' ? '/storage/demo/payments/demo-proof.svg' : null,
                    'proof_note' => $paymentMethod === 'whish_money' ? 'Demo proof only - no real money was sent.' : null,
                    'verified_at' => $paymentStatus === 'paid' ? now()->subHours(1) : null,
                    'meta' => ['demo_mode' => true, 'instructions' => 'Public demo transaction. No live payment processor was used.'],
                ]
            );
        }
    }

    private function seedReviews(Restaurant $restaurant): void
    {
        $order = Order::query()->where('restaurant_id', $restaurant->id)->where('status', 'delivered')->first();
        $customer = Customer::query()->where('restaurant_id', $restaurant->id)->first();

        if (! $order || ! $customer) {
            return;
        }

        Review::query()->updateOrCreate(
            ['restaurant_id' => $restaurant->id, 'order_id' => $order->id],
            [
                'customer_id' => $customer->id,
                'customer_name' => $customer->name,
                'rating' => 5,
                'comment' => 'Smooth ordering, clear tracking, and the storefront felt premium.',
                'is_approved' => true,
            ]
        );

        $restaurant->recalculateRating();
    }

    private function seedPlatformBranding($businesses): void
    {
        $ids = $businesses->pluck('id')->filter()->values()->all();
        $settings = PlatformSetting::current();

        $payload = [
            'platform_name' => 'OSDOO Demo',
            'platform_logo' => '/storage/demo/platform/osdoo-logo.svg',
            'platform_favicon' => '/storage/demo/platform/osdoo-favicon.svg',
            'brand_display_mode' => 'logo_and_text',
            'support_email' => 'hello@osdoo.demo',
            'support_phone' => '+961 3 000 000',
            'website_url' => 'https://demo.osdoo.com',
            'homepage_variant' => 'B',
            'hero_title' => 'OSDOO commerce, live in one polished demo',
            'hero_subtitle' => 'Explore restaurant ordering, grocery storefronts, hybrid commerce, POS, drivers, admin controls, and real-time order tracking in a safe public demo.',
            'hero_cta_text' => 'Explore the marketplace',
            'hero_cta_secondary' => 'Open demo dashboard',
            'show_features_section' => true,
            'show_restaurants_section' => true,
            'show_pricing_section' => true,
            'primary_color' => '#0f766e',
            'secondary_color' => '#111827',
            'footer_text' => 'OSDOO public demo - all payments and data are demo-safe.',
            'public_marketplace_enabled' => true,
            'public_marketplace_heading' => 'Discover live demo businesses',
            'public_marketplace_subheading' => 'Restaurant, grocery, and hybrid storefronts seeded with realistic products, stories, banners, orders, drivers, and payment flows.',
            'public_marketplace_search_placeholder' => 'Search meals, groceries, stores, and demo products',
            'public_marketplace_show_location_label' => true,
            'public_marketplace_show_categories' => true,
            'public_marketplace_show_hero_promo' => true,
            'public_marketplace_hero_promo_label' => 'Public demo',
            'public_marketplace_hero_promo_title' => 'Checkout, track, and manage orders without real payments',
            'public_marketplace_hero_promo_subtitle' => 'Use cash or demo proof upload. No live card processor or real money is required.',
            'public_marketplace_hero_promo_cta_text' => 'Start exploring',
            'public_marketplace_hero_promo_cta_target' => '/discover',
            'public_marketplace_hero_promo_image' => '/storage/demo/banners/discover-hero.svg',
            'public_marketplace_show_deals_carousel' => true,
            'public_marketplace_deals_title' => 'Demo deals buyers can inspect',
            'public_marketplace_deals_subtitle' => 'Promotions, smart ranking, and storefront merchandising are all populated.',
            'public_marketplace_deals_limit' => 12,
            'public_marketplace_show_featured_section' => true,
            'public_marketplace_show_sponsored_section' => true,
            'public_marketplace_show_rating' => true,
            'public_marketplace_show_review_count' => true,
            'public_marketplace_show_delivery_time' => true,
            'public_marketplace_show_price_level' => true,
            'public_marketplace_show_tags' => true,
            'discover_categories' => [
                ['id' => 'restaurants', 'name' => 'Restaurants', 'key' => 'restaurants', 'image' => '/storage/demo/categories/restaurants.svg', 'active' => true, 'order' => 1],
                ['id' => 'grocery', 'name' => 'Grocery', 'key' => 'grocery', 'image' => '/storage/demo/categories/grocery.svg', 'active' => true, 'order' => 2],
                ['id' => 'hybrid', 'name' => 'Hybrid', 'key' => 'hybrid', 'image' => '/storage/demo/categories/ready-to-eat.svg', 'active' => true, 'order' => 3],
            ],
            'discover_sections' => [
                ['id' => 'featured-demo', 'title' => 'Featured demo storefronts', 'subtitle' => 'The core buyer journey across food, grocery, and hybrid commerce.', 'type' => 'featured', 'style' => 'carousel', 'business_ids' => $ids, 'active' => true, 'order' => 1],
                ['id' => 'grocery-demo', 'title' => 'Grocery and retail mode', 'subtitle' => 'Sections, banners, promotions, and product discovery for store operators.', 'type' => 'grocery', 'style' => 'grid', 'business_ids' => $ids, 'active' => true, 'order' => 2],
                ['id' => 'restaurant-demo', 'title' => 'Restaurant and POS mode', 'subtitle' => 'Menu ordering, table flow, driver workflow, and dashboard operations.', 'type' => 'restaurants', 'style' => 'carousel', 'business_ids' => $ids, 'active' => true, 'order' => 3],
            ],
            'public_marketplace_promo_banners' => [
                ['id' => 'demo-checkout', 'image' => '/storage/demo/banners/demo-checkout.svg', 'title' => 'Demo checkout is safe', 'subtitle' => 'Place orders without charging a real card.', 'cta_text' => 'Try checkout', 'cta_link' => '/discover', 'active' => true, 'order' => 1],
                ['id' => 'demo-dashboard', 'image' => '/storage/demo/banners/demo-dashboard.svg', 'title' => 'Dashboards are ready', 'subtitle' => 'Admin, owner, driver, and POS data are preloaded.', 'cta_text' => 'Sign in', 'cta_link' => '/login', 'active' => true, 'order' => 2],
            ],
            'maintenance_enabled' => false,
            'maintenance_allow_admin_access' => true,
            'maintenance_allow_owner_access' => true,
        ];

        foreach ($payload as $key => $value) {
            if (! Schema::hasColumn('platform_settings', $key)) {
                unset($payload[$key]);
            }
        }

        $settings->forceFill($payload)->save();
    }

    private function restaurantPayload(array $values): array
    {
        $payload = [
            'name' => $values['name'],
            'email' => $values['email'],
            'phone' => $values['phone'],
            'is_active' => true,
            'is_verified' => true,
            'approval_status' => 'approved',
        ];

        foreach ($values as $key => $value) {
            if (Schema::hasColumn('restaurants', $key)) {
                $payload[$key] = $value;
            }
        }

        return $payload;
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

        DB::table('settings')->updateOrInsert(['restaurant_id' => $restaurantId], $payload);
    }

    private function seedPaymentMethods(int $restaurantId, string $accountName, string $phone, string $accountNumber): void
    {
        PaymentMethod::query()->updateOrCreate(
            ['restaurant_id' => $restaurantId, 'type' => 'cod'],
            [
                'name' => 'Cash',
                'is_active' => true,
                'instructions' => 'Demo only: choose cash to complete checkout without real payment.',
                'payment_link' => null,
            ]
        );

        PaymentMethod::query()->updateOrCreate(
            ['restaurant_id' => $restaurantId, 'type' => 'whish_money'],
            [
                'name' => 'Whish Money',
                'is_active' => true,
                'phone' => $phone,
                'account_name' => $accountName,
                'account_number' => $accountNumber,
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
