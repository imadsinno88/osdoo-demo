<?php

namespace Database\Seeders;

use App\Models\Brand;
use App\Models\Category;
use App\Models\Item;
use App\Models\MarketplaceCategory;
use App\Models\MarketplacePromotion;
use App\Models\PaymentMethod;
use App\Models\Plan;
use App\Models\Restaurant;
use App\Models\StoreBanner;
use App\Models\StoreSection;
use App\Models\Subscription;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class DemoMarketplaceSeeder extends Seeder
{
    public function run(): void
    {
        $restaurant = Restaurant::query()->updateOrCreate(
            ['slug' => 'freshmart-demo'],
            $this->restaurantAttributes()
        );

        $ownerPayload = [
            'name' => 'Urban Basket Owner',
            'password' => Hash::make('Demo1234!'),
            'role' => 'owner',
            'restaurant_id' => $restaurant->id,
        ];

        if (Schema::hasColumn('users', 'phone')) {
            $ownerPayload['phone'] = '03999000';
        }

        User::query()->updateOrCreate(
            ['email' => 'grocery@osdoo.demo'],
            $ownerPayload
        );

        $this->upsertSettings($restaurant->id, [
            'restaurant_name' => 'Urban Basket',
            'name' => 'Urban Basket',
            'email' => 'grocery@osdoo.demo',
            'phone' => '03999000',
            'address' => 'Hamra Street, Beirut',
            'brand_name' => 'Urban Basket',
            'description' => 'A polished grocery demo with fresh produce, butchery, beauty, electronics, banners, sections, and promotions.',
            'primary_color' => '#14b8a6',
            'secondary_color' => '#0f172a',
            'logo_url' => '/storage/demo/stores/freshmart-logo.svg',
            'accepts_orders' => true,
            'enable_table_order' => false,
            'enable_pickup' => true,
            'enable_delivery' => true,
            'use_schedule' => false,
            'min_order' => 0,
            'delivery_fee' => 3,
            'delivery_time' => 35,
            'cash' => true,
            'whish_money' => true,
            'monty_pay' => false,
            'montypay_enabled' => false,
            'card_ready' => false,
        ]);

        $this->seedPaymentMethods($restaurant->id);
        $this->ensureMarketplaceCategoriesExist();
        $this->seedGlobalMarketplaceCategoryImages();

        $marketplaceCategories = $this->resolveMarketplaceCategories();
        $menuCategories = $this->seedMenuCategories($restaurant->id);
        $brands = $this->seedBrands($restaurant->id);
        $items = $this->seedItems($restaurant->id, $menuCategories, $brands, $marketplaceCategories);
        $sections = $this->seedSections($restaurant->id, $marketplaceCategories, $items);
        $this->seedBanners($restaurant->id, $sections);
        $this->seedPromotions($restaurant->id, $marketplaceCategories, $brands, $items);

        $plan = Plan::query()->where('name', 'Marketplace Pro')->first();
        if ($plan) {
            Subscription::query()->updateOrCreate(
                [
                    'restaurant_id' => $restaurant->id,
                    'plan_id' => $plan->id,
                ],
                [
                    'start_date' => Carbon::now()->subDays(5),
                    'end_date' => Carbon::now()->addDays(25),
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
            'name' => 'Urban Basket',
            'email' => 'grocery@osdoo.demo',
            'phone' => '03999000',
            'is_active' => true,
        ];

        if (Schema::hasColumn('restaurants', 'business_mode')) {
            $attributes['business_mode'] = 'grocery';
        }
        if (Schema::hasColumn('restaurants', 'store_type')) {
            $attributes['store_type'] = null;
        }
        if (Schema::hasColumn('restaurants', 'cover_image')) {
            $attributes['cover_image'] = '/storage/demo/stores/freshmart-cover.svg';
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
        if (Schema::hasColumn('restaurants', 'is_sponsored')) {
            $attributes['is_sponsored'] = true;
        }
        if (Schema::hasColumn('restaurants', 'listing_priority')) {
            $attributes['listing_priority'] = 80;
        }
        if (Schema::hasColumn('restaurants', 'featured_until')) {
            $attributes['featured_until'] = Carbon::now()->addMonths(3);
        }
        if (Schema::hasColumn('restaurants', 'sponsored_until')) {
            $attributes['sponsored_until'] = Carbon::now()->addMonths(2);
        }
        if (Schema::hasColumn('restaurants', 'price_level')) {
            $attributes['price_level'] = 2;
        }
        if (Schema::hasColumn('restaurants', 'marketplace_tags')) {
            $attributes['marketplace_tags'] = ['grocery', 'beauty', 'electronics', 'fast delivery'];
        }
        if (Schema::hasColumn('restaurants', 'discount_percent')) {
            $attributes['discount_percent'] = 20;
        }
        if (Schema::hasColumn('restaurants', 'promo_label')) {
            $attributes['promo_label'] = 'Fresh deals every day';
        }
        if (Schema::hasColumn('restaurants', 'has_free_delivery')) {
            $attributes['has_free_delivery'] = true;
        }
        if (Schema::hasColumn('restaurants', 'commission_percentage')) {
            $attributes['commission_percentage'] = 12.5;
        }

        return $attributes;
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
                'instructions' => 'Demo only: choose cash to complete checkout without real payment.',
                'payment_link' => null,
            ]
        );

        PaymentMethod::query()->updateOrCreate(
            ['restaurant_id' => $restaurantId, 'type' => 'whish_money'],
            [
                'name' => 'Whish Money',
                'is_active' => true,
                'phone' => '03999000',
                'account_name' => 'Urban Basket Demo',
                'account_number' => 'WHISH-FRESH-001',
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

    private function seedGlobalMarketplaceCategoryImages(): void
    {
        $imageMap = [
            'grocery' => '/storage/demo/categories/grocery.svg',
            'beauty' => '/storage/demo/categories/beauty.svg',
            'electronics' => '/storage/demo/categories/electronics.svg',
            'fruits-vegetables' => '/storage/demo/categories/fruits-vegetables.svg',
            'meat-fish' => '/storage/demo/categories/meat-fish.svg',
            'fresh-chicken' => '/storage/demo/categories/fresh-chicken.svg',
            'fresh-meat' => '/storage/demo/categories/fresh-meat.svg',
            'fresh-fish' => '/storage/demo/categories/fresh-fish.svg',
            'frozen-chicken' => '/storage/demo/categories/frozen-chicken.svg',
            'frozen-beef' => '/storage/demo/categories/frozen-beef.svg',
        ];

        foreach ($imageMap as $slug => $imagePath) {
            $category = MarketplaceCategory::query()->where('slug', $slug)->first();
            if (!$category) {
                continue;
            }

            $category->update([
                'image_path' => $imagePath,
                'is_active' => true,
            ]);
        }
    }

    private function ensureMarketplaceCategoriesExist(): void
    {
        $definitions = [
            ['name' => 'Grocery', 'slug' => 'grocery', 'parent' => null, 'sort_order' => 10],
            ['name' => 'Beauty', 'slug' => 'beauty', 'parent' => null, 'sort_order' => 20],
            ['name' => 'Electronics', 'slug' => 'electronics', 'parent' => null, 'sort_order' => 30],
            ['name' => 'Fruits & Vegetables', 'slug' => 'fruits-vegetables', 'parent' => 'grocery', 'sort_order' => 10],
            ['name' => 'Meat & Fish', 'slug' => 'meat-fish', 'parent' => 'grocery', 'sort_order' => 20],
            ['name' => 'Fresh Chicken', 'slug' => 'fresh-chicken', 'parent' => 'meat-fish', 'sort_order' => 10],
            ['name' => 'Fresh Meat', 'slug' => 'fresh-meat', 'parent' => 'meat-fish', 'sort_order' => 20],
            ['name' => 'Fresh Fish', 'slug' => 'fresh-fish', 'parent' => 'meat-fish', 'sort_order' => 30],
            ['name' => 'Frozen Chicken', 'slug' => 'frozen-chicken', 'parent' => 'meat-fish', 'sort_order' => 40],
            ['name' => 'Frozen Beef', 'slug' => 'frozen-beef', 'parent' => 'meat-fish', 'sort_order' => 50],
        ];

        $resolved = [];

        foreach ($definitions as $definition) {
            $attributes = [
                'restaurant_id' => null,
                'parent_id' => $definition['parent'] ? ($resolved[$definition['parent']]->id ?? null) : null,
                'name' => $definition['name'],
                'sort_order' => $definition['sort_order'],
                'is_active' => true,
            ];

            if (Schema::hasColumn('marketplace_categories', 'is_global')) {
                $attributes['is_global'] = true;
            }

            $resolved[$definition['slug']] = MarketplaceCategory::query()->updateOrCreate(
                ['slug' => Str::slug($definition['slug']) ?: $definition['slug']],
                $attributes
            );
        }
    }

    private function resolveMarketplaceCategories(): array
    {
        $slugs = [
            'grocery',
            'beauty',
            'electronics',
            'fruits-vegetables',
            'meat-fish',
            'fresh-chicken',
            'fresh-meat',
            'fresh-fish',
            'frozen-chicken',
            'frozen-beef',
        ];

        $resolved = [];
        foreach ($slugs as $slug) {
            $resolved[$slug] = MarketplaceCategory::query()->where('slug', $slug)->firstOrFail();
        }

        return $resolved;
    }

    private function seedBrands(int $restaurantId): array
    {
        $brandNames = [
            'Fresh Farm',
            'Ocean Catch',
            'Butcher Choice',
            'Green Basket',
            'Bella Care',
            'Spark Tech',
            'Frost Line',
            'Daily Pantry',
        ];

        $brands = [];
        foreach ($brandNames as $name) {
            $brand = Brand::query()->updateOrCreate(
                [
                    'restaurant_id' => $restaurantId,
                    'slug' => Str::slug($name),
                ],
                [
                    'name' => $name,
                    'is_active' => true,
                ]
            );
            $brands[$name] = $brand;
        }

        return $brands;
    }

    private function seedMenuCategories(int $restaurantId): array
    {
        $definitions = [
            'Produce' => '/storage/demo/categories/fruits-vegetables.svg',
            'Poultry' => '/storage/demo/categories/fresh-chicken.svg',
            'Butchery' => '/storage/demo/categories/fresh-meat.svg',
            'Seafood' => '/storage/demo/categories/fresh-fish.svg',
            'Frozen' => '/storage/demo/categories/frozen-beef.svg',
            'Beauty' => '/storage/demo/categories/beauty.svg',
            'Electronics' => '/storage/demo/categories/electronics.svg',
        ];

        $categories = [];
        foreach ($definitions as $name => $image) {
            $categories[$name] = Category::query()->updateOrCreate(
                [
                    'restaurant_id' => $restaurantId,
                    'name' => $name,
                ],
                [
                    'image' => $image,
                    'is_active' => true,
                ]
            );
        }

        return $categories;
    }

    private function seedItems(
        int $restaurantId,
        array $menuCategories,
        array $brands,
        array $marketplaceCategories
    ): array {
        $productRows = [
            ['name' => 'Banana Bunch', 'menu' => 'Produce', 'brand' => 'Green Basket', 'marketplace' => 'fruits-vegetables', 'price' => 1.80, 'image' => '/storage/demo/categories/fruits-vegetables.svg', 'description' => 'Sweet ripe bananas in a family bunch.', 'orders_count' => 21, 'views_count' => 95, 'days' => 1],
            ['name' => 'Cherry Tomatoes', 'menu' => 'Produce', 'brand' => 'Green Basket', 'marketplace' => 'fruits-vegetables', 'price' => 2.25, 'image' => '/storage/demo/categories/fruits-vegetables.svg', 'description' => 'Fresh cherry tomatoes packed for salads and snacks.', 'orders_count' => 18, 'views_count' => 70, 'days' => 2],
            ['name' => 'Baby Spinach', 'menu' => 'Produce', 'brand' => 'Green Basket', 'marketplace' => 'fruits-vegetables', 'price' => 2.10, 'image' => '/storage/demo/categories/fruits-vegetables.svg', 'description' => 'Tender spinach leaves washed and ready to serve.', 'orders_count' => 14, 'views_count' => 61, 'days' => 4],
            ['name' => 'Avocado Pack', 'menu' => 'Produce', 'brand' => 'Green Basket', 'marketplace' => 'fruits-vegetables', 'price' => 4.60, 'image' => '/storage/demo/categories/fruits-vegetables.svg', 'description' => 'Creamy avocados selected for breakfast and salads.', 'orders_count' => 12, 'views_count' => 48, 'days' => 3],
            ['name' => 'Sweet Oranges', 'menu' => 'Produce', 'brand' => 'Fresh Farm', 'marketplace' => 'fruits-vegetables', 'price' => 3.40, 'image' => '/storage/demo/categories/fruits-vegetables.svg', 'description' => 'Juicy oranges packed for fresh juice and lunch boxes.', 'orders_count' => 16, 'views_count' => 56, 'days' => 6],
            ['name' => 'Cucumber Tray', 'menu' => 'Produce', 'brand' => 'Fresh Farm', 'marketplace' => 'fruits-vegetables', 'price' => 1.95, 'image' => '/storage/demo/categories/fruits-vegetables.svg', 'description' => 'Crunchy cucumbers for salads and cold mezze.', 'orders_count' => 11, 'views_count' => 37, 'days' => 7],

            ['name' => 'Whole Chicken', 'menu' => 'Poultry', 'brand' => 'Fresh Farm', 'marketplace' => 'fresh-chicken', 'price' => 7.90, 'image' => '/storage/demo/categories/fresh-chicken.svg', 'description' => 'Clean whole chicken ready for roasting.', 'orders_count' => 22, 'views_count' => 81, 'days' => 1],
            ['name' => 'Chicken Breast Fillets', 'menu' => 'Poultry', 'brand' => 'Fresh Farm', 'marketplace' => 'fresh-chicken', 'price' => 6.75, 'image' => '/storage/demo/categories/fresh-chicken.svg', 'description' => 'Lean chicken fillets perfect for quick meals.', 'orders_count' => 28, 'views_count' => 108, 'days' => 1],
            ['name' => 'Chicken Wings Family Pack', 'menu' => 'Poultry', 'brand' => 'Fresh Farm', 'marketplace' => 'fresh-chicken', 'price' => 5.95, 'image' => '/storage/demo/categories/fresh-chicken.svg', 'description' => 'Family-size wings pack for grilling or frying.', 'orders_count' => 19, 'views_count' => 74, 'days' => 5],
            ['name' => 'Marinated Chicken Cubes', 'menu' => 'Poultry', 'brand' => 'Fresh Farm', 'marketplace' => 'fresh-chicken', 'price' => 7.20, 'image' => '/storage/demo/categories/fresh-chicken.svg', 'description' => 'Pre-marinated chicken cubes ready for skewers.', 'orders_count' => 15, 'views_count' => 57, 'days' => 3],

            ['name' => 'Beef Cubes', 'menu' => 'Butchery', 'brand' => 'Butcher Choice', 'marketplace' => 'fresh-meat', 'price' => 9.80, 'image' => '/storage/demo/categories/fresh-meat.svg', 'description' => 'Fresh beef cubes cut for stews and skillet dishes.', 'orders_count' => 17, 'views_count' => 66, 'days' => 2],
            ['name' => 'Lamb Chops', 'menu' => 'Butchery', 'brand' => 'Butcher Choice', 'marketplace' => 'fresh-meat', 'price' => 13.90, 'image' => '/storage/demo/categories/fresh-meat.svg', 'description' => 'Tender lamb chops trimmed and ready for grilling.', 'orders_count' => 9, 'views_count' => 42, 'days' => 8],
            ['name' => 'Minced Beef', 'menu' => 'Butchery', 'brand' => 'Butcher Choice', 'marketplace' => 'fresh-meat', 'price' => 6.30, 'image' => '/storage/demo/categories/fresh-meat.svg', 'description' => 'Fresh minced beef for burgers, kofta, and sauces.', 'orders_count' => 24, 'views_count' => 91, 'days' => 2],
            ['name' => 'Ribeye Steak', 'menu' => 'Butchery', 'brand' => 'Butcher Choice', 'marketplace' => 'fresh-meat', 'price' => 14.75, 'image' => '/storage/demo/categories/fresh-meat.svg', 'description' => 'Premium ribeye steak with rich marbling.', 'orders_count' => 8, 'views_count' => 39, 'days' => 9],

            ['name' => 'Salmon Fillet', 'menu' => 'Seafood', 'brand' => 'Ocean Catch', 'marketplace' => 'fresh-fish', 'price' => 11.50, 'image' => '/storage/demo/categories/fresh-fish.svg', 'description' => 'Fresh salmon fillets cut for oven or grill.', 'orders_count' => 20, 'views_count' => 77, 'days' => 1],
            ['name' => 'Sea Bass Whole', 'menu' => 'Seafood', 'brand' => 'Ocean Catch', 'marketplace' => 'fresh-fish', 'price' => 8.90, 'image' => '/storage/demo/categories/fresh-fish.svg', 'description' => 'Whole sea bass cleaned and ready for baking.', 'orders_count' => 13, 'views_count' => 51, 'days' => 4],
            ['name' => 'Shrimp Box', 'menu' => 'Seafood', 'brand' => 'Ocean Catch', 'marketplace' => 'fresh-fish', 'price' => 12.40, 'image' => '/storage/demo/categories/fresh-fish.svg', 'description' => 'Fresh shrimp box for pasta, risotto, and grills.', 'orders_count' => 16, 'views_count' => 64, 'days' => 3],
            ['name' => 'Tuna Steak', 'menu' => 'Seafood', 'brand' => 'Ocean Catch', 'marketplace' => 'fresh-fish', 'price' => 10.20, 'image' => '/storage/demo/categories/fresh-fish.svg', 'description' => 'Thick tuna steaks for a quick sear.', 'orders_count' => 10, 'views_count' => 43, 'days' => 6],

            ['name' => 'Frozen Chicken Nuggets', 'menu' => 'Frozen', 'brand' => 'Frost Line', 'marketplace' => 'frozen-chicken', 'price' => 4.25, 'image' => '/storage/demo/categories/frozen-chicken.svg', 'description' => 'Crispy frozen nuggets for easy family meals.', 'orders_count' => 26, 'views_count' => 97, 'days' => 1],
            ['name' => 'Frozen Chicken Breast', 'menu' => 'Frozen', 'brand' => 'Frost Line', 'marketplace' => 'frozen-chicken', 'price' => 5.60, 'image' => '/storage/demo/categories/frozen-chicken.svg', 'description' => 'Portioned frozen chicken breast for weekly prep.', 'orders_count' => 14, 'views_count' => 52, 'days' => 7],
            ['name' => 'Frozen Chicken Burger Patties', 'menu' => 'Frozen', 'brand' => 'Frost Line', 'marketplace' => 'frozen-chicken', 'price' => 5.10, 'image' => '/storage/demo/categories/frozen-chicken.svg', 'description' => 'Frozen patties that go from freezer to pan fast.', 'orders_count' => 18, 'views_count' => 68, 'days' => 5],
            ['name' => 'Frozen Beef Burger Patties', 'menu' => 'Frozen', 'brand' => 'Daily Pantry', 'marketplace' => 'frozen-beef', 'price' => 6.45, 'image' => '/storage/demo/categories/frozen-beef.svg', 'description' => 'Juicy frozen beef patties for weeknight burgers.', 'orders_count' => 23, 'views_count' => 84, 'days' => 2],
            ['name' => 'Frozen Meatballs', 'menu' => 'Frozen', 'brand' => 'Daily Pantry', 'marketplace' => 'frozen-beef', 'price' => 4.90, 'image' => '/storage/demo/categories/frozen-beef.svg', 'description' => 'Classic meatballs ready for pasta or subs.', 'orders_count' => 12, 'views_count' => 49, 'days' => 8],
            ['name' => 'Frozen Beef Strips', 'menu' => 'Frozen', 'brand' => 'Daily Pantry', 'marketplace' => 'frozen-beef', 'price' => 6.90, 'image' => '/storage/demo/categories/frozen-beef.svg', 'description' => 'Frozen beef strips for stir-fry and wraps.', 'orders_count' => 11, 'views_count' => 41, 'days' => 10],

            ['name' => 'Gentle Face Wash', 'menu' => 'Beauty', 'brand' => 'Bella Care', 'marketplace' => 'beauty', 'price' => 5.75, 'image' => '/storage/demo/categories/beauty.svg', 'description' => 'Daily cleanser with a soft fresh scent.', 'orders_count' => 9, 'views_count' => 58, 'days' => 3],
            ['name' => 'Moisture Shampoo', 'menu' => 'Beauty', 'brand' => 'Bella Care', 'marketplace' => 'beauty', 'price' => 6.10, 'image' => '/storage/demo/categories/beauty.svg', 'description' => 'Hydrating shampoo for normal to dry hair.', 'orders_count' => 7, 'views_count' => 46, 'days' => 6],
            ['name' => 'Daily Body Lotion', 'menu' => 'Beauty', 'brand' => 'Bella Care', 'marketplace' => 'beauty', 'price' => 6.85, 'image' => '/storage/demo/categories/beauty.svg', 'description' => 'Lightweight lotion for smooth daily care.', 'orders_count' => 6, 'views_count' => 35, 'days' => 9],

            ['name' => 'Wireless Earbuds', 'menu' => 'Electronics', 'brand' => 'Spark Tech', 'marketplace' => 'electronics', 'price' => 24.90, 'image' => '/storage/demo/categories/electronics.svg', 'description' => 'Compact wireless earbuds with charging case.', 'orders_count' => 5, 'views_count' => 62, 'days' => 4],
            ['name' => 'USB-C Fast Charger', 'menu' => 'Electronics', 'brand' => 'Spark Tech', 'marketplace' => 'electronics', 'price' => 12.40, 'image' => '/storage/demo/categories/electronics.svg', 'description' => 'Reliable fast charger for phones and tablets.', 'orders_count' => 8, 'views_count' => 53, 'days' => 5],
            ['name' => 'Smart LED Lamp', 'menu' => 'Electronics', 'brand' => 'Spark Tech', 'marketplace' => 'electronics', 'price' => 18.75, 'image' => '/storage/demo/categories/electronics.svg', 'description' => 'App-ready desk lamp with multiple light modes.', 'orders_count' => 4, 'views_count' => 44, 'days' => 11],
        ];

        $items = [];

        foreach ($productRows as $row) {
            $item = Item::query()->updateOrCreate(
                [
                    'restaurant_id' => $restaurantId,
                    'name' => $row['name'],
                ],
                [
                    'restaurant_id' => $restaurantId,
                    'category_id' => $menuCategories[$row['menu']]->id,
                    'brand_id' => $brands[$row['brand']]->id,
                    'marketplace_category_id' => $marketplaceCategories[$row['marketplace']]->id,
                    'description' => $row['description'],
                    'price' => $row['price'],
                    'image' => $row['image'],
                    'is_available' => true,
                    'orders_count' => $row['orders_count'],
                    'views_count' => $row['views_count'],
                    'last_ordered_at' => Carbon::now()->subDays($row['days']),
                ]
            );

            $items[$row['name']] = $item;
        }

        return $items;
    }

    private function seedSections(int $restaurantId, array $marketplaceCategories, array $items): array
    {
        $freshChicken = StoreSection::query()->updateOrCreate(
            ['restaurant_id' => $restaurantId, 'title' => 'Fresh Chicken'],
            [
                'subtitle' => 'Everyday poultry picks ready for today’s meals.',
                'type' => 'category',
                'source_type' => 'category',
                'marketplace_category_id' => $marketplaceCategories['fresh-chicken']->id,
                'is_active' => true,
                'sort_order' => 10,
                'items_limit' => 12,
                'layout' => 'horizontal',
            ]
        );

        $deals = StoreSection::query()->updateOrCreate(
            ['restaurant_id' => $restaurantId, 'title' => 'Deals'],
            [
                'subtitle' => 'Hot picks with active savings and fast add-to-cart appeal.',
                'type' => 'custom',
                'source_type' => 'manual',
                'marketplace_category_id' => null,
                'is_active' => true,
                'sort_order' => 20,
                'items_limit' => 12,
                'layout' => 'horizontal',
            ]
        );

        $popular = StoreSection::query()->updateOrCreate(
            ['restaurant_id' => $restaurantId, 'title' => 'Most Popular'],
            [
                'subtitle' => 'Best sellers shoppers keep reordering this week.',
                'type' => 'custom',
                'source_type' => 'manual',
                'marketplace_category_id' => null,
                'is_active' => true,
                'sort_order' => 30,
                'items_limit' => 12,
                'layout' => 'horizontal',
            ]
        );

        $deals->manualItems()->sync([
            $items['Chicken Breast Fillets']->id => ['sort_order' => 10],
            $items['Frozen Beef Burger Patties']->id => ['sort_order' => 20],
            $items['Gentle Face Wash']->id => ['sort_order' => 30],
            $items['Wireless Earbuds']->id => ['sort_order' => 40],
        ]);

        $popular->manualItems()->sync([
            $items['Banana Bunch']->id => ['sort_order' => 10],
            $items['Whole Chicken']->id => ['sort_order' => 20],
            $items['Salmon Fillet']->id => ['sort_order' => 30],
            $items['Frozen Chicken Nuggets']->id => ['sort_order' => 40],
            $items['USB-C Fast Charger']->id => ['sort_order' => 50],
        ]);

        return [
            'fresh_chicken' => $freshChicken,
            'deals' => $deals,
            'popular' => $popular,
        ];
    }

    private function seedBanners(int $restaurantId, array $sections): void
    {
        $activeFrom = Carbon::now()->subDays(2);
        $activeUntil = Carbon::now()->addMonths(2);

        $banners = [
            [
                'title' => 'FreshMart Hero',
                'image_path' => '/storage/demo/banners/homepage-top.svg',
                'placement' => StoreBanner::PLACEMENT_HOMEPAGE_TOP,
                'store_section_id' => null,
                'sort_order' => 10,
            ],
            [
                'title' => 'Midweek Market Picks',
                'image_path' => '/storage/demo/banners/homepage-between.svg',
                'placement' => StoreBanner::PLACEMENT_HOMEPAGE_BETWEEN,
                'store_section_id' => null,
                'sort_order' => 20,
            ],
            [
                'title' => 'Category Spotlight',
                'image_path' => '/storage/demo/banners/category-top.svg',
                'placement' => StoreBanner::PLACEMENT_CATEGORY_TOP,
                'store_section_id' => null,
                'sort_order' => 30,
            ],
            [
                'title' => 'Deals After Section',
                'image_path' => '/storage/demo/banners/section-after.svg',
                'placement' => StoreBanner::PLACEMENT_SECTION_AFTER,
                'store_section_id' => $sections['deals']->id,
                'sort_order' => 40,
            ],
        ];

        foreach ($banners as $banner) {
            StoreBanner::query()->updateOrCreate(
                [
                    'restaurant_id' => $restaurantId,
                    'title' => $banner['title'],
                ],
                [
                    'image_path' => $banner['image_path'],
                    'placement' => $banner['placement'],
                    'store_section_id' => $banner['store_section_id'],
                    'link_type' => null,
                    'link_value' => null,
                    'is_active' => true,
                    'sort_order' => $banner['sort_order'],
                    'starts_at' => $activeFrom,
                    'ends_at' => $activeUntil,
                ]
            );
        }
    }

    private function seedPromotions(
        int $restaurantId,
        array $marketplaceCategories,
        array $brands,
        array $items
    ): void {
        $start = Carbon::now()->subDays(1);
        $end = Carbon::now()->addMonths(1);

        MarketplacePromotion::query()->updateOrCreate(
            [
                'restaurant_id' => $restaurantId,
                'title' => '20% Off Fresh Chicken',
            ],
            [
                'type' => 'percentage',
                'value' => 20,
                'applies_to' => 'category',
                'item_id' => null,
                'marketplace_category_id' => $marketplaceCategories['fresh-chicken']->id,
                'brand_id' => null,
                'starts_at' => $start,
                'ends_at' => $end,
                'is_active' => true,
                'sort_order' => 10,
            ]
        );

        MarketplacePromotion::query()->updateOrCreate(
            [
                'restaurant_id' => $restaurantId,
                'title' => '$2 Off Salmon Fillet',
            ],
            [
                'type' => 'fixed',
                'value' => 2,
                'applies_to' => 'item',
                'item_id' => $items['Salmon Fillet']->id,
                'marketplace_category_id' => null,
                'brand_id' => null,
                'starts_at' => $start,
                'ends_at' => $end,
                'is_active' => true,
                'sort_order' => 20,
            ]
        );

        MarketplacePromotion::query()->updateOrCreate(
            [
                'restaurant_id' => $restaurantId,
                'title' => '10% Off Bella Care',
            ],
            [
                'type' => 'percentage',
                'value' => 10,
                'applies_to' => 'brand',
                'item_id' => null,
                'marketplace_category_id' => null,
                'brand_id' => $brands['Bella Care']->id,
                'starts_at' => $start,
                'ends_at' => $end,
                'is_active' => true,
                'sort_order' => 30,
            ]
        );
    }
}
