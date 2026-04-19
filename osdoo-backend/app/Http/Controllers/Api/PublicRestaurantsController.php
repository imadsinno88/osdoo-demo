<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Restaurant;
use Carbon\Carbon;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class PublicRestaurantsController extends Controller
{
    public function index()
    {
        $query = Restaurant::query()->with('settings');

        if (Schema::hasColumn('restaurants', 'is_active')) {
            $query->where('is_active', true);
        }

        if (Schema::hasColumn('restaurants', 'visible_publicly')) {
            $query->where('visible_publicly', true);
        }

        if (Schema::hasColumn('restaurants', 'is_approved')) {
            $query->where('is_approved', true);
        }

        $restaurants = $query->latest()->get();

        $data = $restaurants->map(function ($restaurant) {
            $slug = null;

            if (!empty($restaurant->slug)) {
                $slug = $restaurant->slug;
            } elseif (!empty($restaurant->username)) {
                $slug = $restaurant->username;
            } else {
                $slug = Str::slug($restaurant->name ?? ('restaurant-' . $restaurant->id));
            }

            $logo = $restaurant->logo ?? null;
            $logoUrl = $restaurant->settings->logo_url ?? null;
            $coverImage = $this->restaurantValue($restaurant, 'cover_image');

            return [
                'id' => $restaurant->id,
                'name' => $restaurant->name ?? 'Restaurant',
                'slug' => $slug,
                'logo' => $this->resolveImageUrl($logo ?: $logoUrl),
                'image' => $this->resolveImageUrl($logo ?: $logoUrl),
                'cover_image' => $this->resolveImageUrl($coverImage),
                'cover' => $this->resolveImageUrl($coverImage),
                'city' => $restaurant->city ?? null,
                'description' => $restaurant->description ?: ($restaurant->settings->description ?? null),
                'is_verified' => (bool) ($restaurant->is_verified ?? false),
                'is_active' => (bool) ($restaurant->is_active ?? true),
                'is_open_now' => $this->computeOpenNow($restaurant),
            ];
        })->values();

        return response()->json([
            'success' => true,
            'restaurants' => $data,
        ]);
    }

    private function restaurantValue(Restaurant $restaurant, string $column, mixed $fallback = null): mixed
    {
        if (!Schema::hasTable('restaurants') || !Schema::hasColumn('restaurants', $column)) {
            return $fallback;
        }

        return $restaurant->{$column} ?? $fallback;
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

        // Overnight schedule support (e.g. 18:00 -> 02:00)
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
