<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Item;
use App\Models\PaymentMethod;
use App\Models\Restaurant;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

class PublicMenuController extends Controller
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

    public function show(string $slug): JsonResponse
    {
        $restaurant = Restaurant::with('settings')
            ->where('slug', $slug)
            ->where('is_active', true)
            ->first();

        if (!$restaurant) {
            return response()->json([
                'success' => false,
                'message' => 'Restaurant not found',
            ], 404);
        }

        $settings = $restaurant->settings;

        $items = Item::with('category')
            ->where('restaurant_id', $restaurant->id)
            ->where('is_available', true)
            ->orderBy('id', 'asc')
            ->get();

        $categories = $items
            ->pluck('category')
            ->filter()
            ->unique('id')
            ->values()
            ->map(function ($category) use ($items) {
                return [
                    'id' => $category->id,
                    'name' => $category->name,
                    'slug' => $category->slug ?? null,
                    'image' => $this->resolveImageUrl($category->image ?? null),
                    'items_count' => $items->where('category_id', $category->id)->count(),
                ];
            })
            ->values();

        $formattedItems = $items->map(function ($item) {
            return [
                'id' => $item->id,
                'category_id' => $item->category_id,
                'name' => $item->name,
                'description' => $item->description ?? '',
                'price' => round((float) ($item->price ?? 0), 2),
                'image' => $this->resolveImageUrl($item->image),
                'is_available' => (bool) ($item->is_available ?? false),
            ];
        })->values();

        $dbPaymentMethods = PaymentMethod::query()
            ->where('restaurant_id', $restaurant->id)
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->map(function ($method) {
                $type = $this->normalizePaymentType($method->type);

                return [
                    'id' => $method->id,
                    'name' => $method->name,
                    'type' => $type,
                    'phone' => $method->phone,
                    'account_name' => $method->account_name,
                    'account_number' => $method->account_number,
                    'instructions' => $method->instructions,
                    'payment_link' => $method->payment_link,
                    'sort_order' => (int) ($method->sort_order ?? 0),
                ];
            })
            ->values();

        $legacyPaymentMethods = collect();

        if ((bool) ($settings->cash ?? true)) {
            $legacyPaymentMethods->push([
                'id' => null,
                'name' => 'Cash on Delivery',
                'type' => 'cod',
                'phone' => null,
                'account_name' => null,
                'account_number' => null,
                'instructions' => 'Pay with cash when your order arrives.',
                'payment_link' => null,
                'sort_order' => 0,
            ]);
        }

        if ((bool) ($settings->whish_money ?? false)) {
            $legacyPaymentMethods->push([
                'id' => null,
                'name' => 'Whish Money',
                'type' => 'whish_money',
                'phone' => null,
                'account_name' => null,
                'account_number' => null,
                'instructions' => 'Complete payment using Whish Money instructions provided by the restaurant.',
                'payment_link' => null,
                'sort_order' => 1,
            ]);
        }

        if ((bool) ($settings->monty_pay ?? false)) {
            $legacyPaymentMethods->push([
                'id' => null,
                'name' => 'MontyPay',
                'type' => 'card',
                'phone' => null,
                'account_name' => null,
                'account_number' => null,
                'instructions' => 'Complete payment online using the restaurant payment link.',
                'payment_link' => null,
                'sort_order' => 2,
            ]);
        }

        $paymentMethods = $this->mergePaymentMethods($dbPaymentMethods, $legacyPaymentMethods);

        $cashEnabled = $paymentMethods->contains(fn ($method) => $method['type'] === 'cod');
        $whishEnabled = $paymentMethods->contains(fn ($method) => $method['type'] === 'whish_money');
        $montyEnabled = $paymentMethods->contains(fn ($method) => $method['type'] === 'card');
        $rawMenuTemplate = $this->restaurantValue($restaurant, 'menu_template');
        $menuTemplate = $this->normalizeMenuTemplate($rawMenuTemplate);

        return response()->json([
            'success' => true,
            'restaurant' => [
                'id' => $restaurant->id,
                'name' => $restaurant->name,
                'username' => $restaurant->slug,
                'description' => $restaurant->description ?: ($settings->description ?? ''),
                'currency' => 'USD',
                'is_open' => $this->computeOpenNow($restaurant),
                'is_verified' => (bool) ($restaurant->is_verified ?? false),
                'logo' => $this->resolveImageUrl($restaurant->logo ?? ($settings->logo_url ?? null)),
                'cover_image' => $this->resolveImageUrl($this->restaurantValue($restaurant, 'cover_image')),
                'menu_template' => $menuTemplate,
                'menu_template_raw' => $rawMenuTemplate,
                'menu_template_source' => 'menu_template',
                'menu_primary_color' => $this->restaurantValue($restaurant, 'menu_primary_color', '#14B8A6'),
                'menu_accent_color' => $this->restaurantValue($restaurant, 'menu_accent_color', '#F97316'),
                'menu_style' => $this->restaurantValue($restaurant, 'menu_style', 'light'),
                'phone' => $restaurant->phone ?? ($settings->phone ?? null),
                'whatsapp' => $settings->whatsapp ?? ($restaurant->phone ?? null),
                'email' => $settings->email ?? ($restaurant->email ?? null),
                'address' => $settings->address ?? null,
                'instagram' => $this->restaurantValue($restaurant, 'instagram'),
                'facebook' => $this->restaurantValue($restaurant, 'facebook'),
                'tiktok' => $this->restaurantValue($restaurant, 'tiktok'),
                'website' => $this->restaurantValue($restaurant, 'website'),
                'google_maps_link' => $this->restaurantValue($restaurant, 'google_maps_link'),
                'opening_time' => $settings->opening_time ? substr((string) $settings->opening_time, 0, 5) : null,
                'closing_time' => $settings->closing_time ? substr((string) $settings->closing_time, 0, 5) : null,
                'use_schedule' => (bool) ($settings->use_schedule ?? true),

                'accepts_orders' => (bool) ($settings->accepts_orders ?? true),
                'enable_table_order' => (bool) ($settings->enable_table_order ?? true),
                'enable_pickup' => (bool) ($settings->enable_pickup ?? true),
                'enable_delivery' => (bool) ($settings->enable_delivery ?? true),

                'delivery_fee' => (float) ($settings->delivery_fee ?? 0),
                'min_order' => (float) ($settings->min_order ?? 0),
                'delivery_time' => (int) ($settings->delivery_time ?? 30),

                'cash' => $cashEnabled,
                'whish_money' => $whishEnabled,
                'monty_pay' => $montyEnabled,
                'payment_methods' => $paymentMethods->values(),
            ],
            'categories' => $categories,
            'items' => $formattedItems,
        ]);
    }

    private function mergePaymentMethods(Collection $dbMethods, Collection $legacyMethods): Collection
    {
        $merged = collect();

        foreach ($dbMethods as $method) {
            $merged->push($method);
        }

        foreach ($legacyMethods as $legacy) {
            $exists = $merged->contains(function ($method) use ($legacy) {
                return ($method['type'] ?? null) === ($legacy['type'] ?? null);
            });

            if (!$exists) {
                $merged->push($legacy);
            }
        }

        return $merged
            ->sortBy(function ($method) {
                return [
                    (int) ($method['sort_order'] ?? 0),
                    (string) ($method['name'] ?? ''),
                ];
            })
            ->values();
    }

    private function normalizePaymentType(?string $type): string
    {
        $value = strtolower(trim((string) $type));

        if (in_array($value, ['cod', 'cash', 'cash_on_delivery', 'cash on delivery'], true)) {
            return 'cod';
        }

        if (in_array($value, ['whish', 'whish money', 'whish_money'], true)) {
            return 'whish_money';
        }

        if (in_array($value, ['monty_pay', 'montypay', 'tap', 'tap_payments', 'tap payments', 'stripe', 'gateway', 'online_card', 'online-card', 'card_gateway', 'card'], true)) {
            return 'card';
        }

        return 'manual';
    }

    private function resolveImageUrl(?string $image): ?string
    {
        if (!$image) {
            return null;
        }

        if (str_starts_with($image, 'http://') || str_starts_with($image, 'https://')) {
            return $image;
        }

        return url(Storage::disk('public')->url($image));
    }

    private function restaurantValue(Restaurant $restaurant, string $column, mixed $fallback = null): mixed
    {
        if (!Schema::hasTable('restaurants') || !Schema::hasColumn('restaurants', $column)) {
            return $fallback;
        }

        return $restaurant->{$column} ?? $fallback;
    }

    private function normalizeMenuTemplate(?string $value): string
    {
        $template = strtolower(trim((string) $value));

        if (in_array($template, self::MENU_TEMPLATES, true)) {
            return $template;
        }

        return 'modern';
    }

    private function computeOpenNow($restaurant): bool
    {
        $isActive = (bool) ($restaurant->is_active ?? true);

        if (!$isActive) {
            return false;
        }

        $settings = $restaurant->settings;

        if (!$settings) {
            return $isActive;
        }

        $acceptsOrders = (bool) ($settings->accepts_orders ?? true);
        if (!$acceptsOrders) {
            return false;
        }

        $useSchedule = (bool) ($settings->use_schedule ?? true);
        if (!$useSchedule) {
            return true;
        }

        $openingTime = $this->normalizeTime($settings->opening_time ?? null);
        $closingTime = $this->normalizeTime($settings->closing_time ?? null);

        if (!$openingTime || !$closingTime) {
            return true;
        }

        $now = Carbon::now();
        $today = $now->toDateString();

        $openAt = Carbon::parse($today . ' ' . $openingTime);
        $closeAt = Carbon::parse($today . ' ' . $closingTime);

        if ($closeAt->lessThanOrEqualTo($openAt)) {
            if ($now->lessThan($openAt)) {
                $openAt->subDay();
            } else {
                $closeAt->addDay();
            }
        }

        return $now->between($openAt, $closeAt);
    }

    private function normalizeTime($value): ?string
    {
        if (!$value) {
            return null;
        }

        $value = substr((string) $value, 0, 5);

        return preg_match('/^\d{2}:\d{2}$/', $value) ? $value : null;
    }
}
