<?php

namespace App\Http\Middleware;

use App\Models\Brand;
use App\Models\Category;
use App\Models\Item;
use App\Models\MarketplaceCategory;
use App\Models\MarketplacePromotion;
use App\Models\PaymentMethod;
use App\Models\PromoCode;
use App\Models\Restaurant;
use App\Models\StoreBanner;
use App\Models\StoreSection;
use App\Models\Story;
use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnforceDemoModeSafety
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! config('demo.enabled')) {
            return $next($request);
        }

        if ($this->blocksDemoCredentialMutation($request)) {
            return $this->blocked();
        }

        if ($request->isMethod('delete')) {
            return $this->blocked();
        }

        if ($this->blocksSystemOperation($request)) {
            return $this->blocked();
        }

        if ($this->targetsProtectedDemoRecord($request)) {
            return $this->blocked();
        }

        return $next($request);
    }

    private function blocksDemoCredentialMutation(Request $request): bool
    {
        if (! $request->is('api/forgot-password') && ! $request->is('api/reset-password')) {
            return false;
        }

        return in_array(strtolower((string) $request->input('email')), $this->protectedEmails(), true);
    }

    private function blocksSystemOperation(Request $request): bool
    {
        if ($request->isMethod('get')) {
            return false;
        }

        $blockedPatterns = [
            'api/admin/backups/restore/*',
            'api/admin/system/update',
            'api/business/backups/restore/*',
            'api/business/backups/restore-upload',
            'api/business/system/update',
            'api/payments/*/refund',
            'api/payments/*/void',
            'api/payments/*/retry',
            'api/restaurant/subscribe',
            'api/restaurant/subscription/cancel-auto-renew',
            'api/restaurant/stripe/*',
            'api/stripe/create-checkout-session',
        ];

        foreach ($blockedPatterns as $pattern) {
            if ($request->is($pattern)) {
                return true;
            }
        }

        return false;
    }

    private function targetsProtectedDemoRecord(Request $request): bool
    {
        if ($request->isMethod('get')) {
            return false;
        }

        if ($this->targetsProtectedAdminRestaurant($request)) {
            return true;
        }

        if ($this->targetsProtectedMarketplaceCategory($request)) {
            return true;
        }

        $checks = [
            'api/categories/*' => [Category::class, 'restaurant_id'],
            'api/items/*' => [Item::class, 'restaurant_id'],
            'api/brands/*' => [Brand::class, 'restaurant_id'],
            'api/stories/*' => [Story::class, 'restaurant_id'],
            'api/payment-methods/*' => [PaymentMethod::class, 'restaurant_id'],
            'api/store-banners/*' => [StoreBanner::class, 'restaurant_id'],
            'api/store/sections/*' => [StoreSection::class, 'restaurant_id'],
            'api/marketplace-promotions/*' => [MarketplacePromotion::class, 'restaurant_id'],
            'api/promo-codes/*' => [PromoCode::class, 'restaurant_id'],
            'api/restaurant/drivers/*' => [User::class, 'restaurant_id'],
        ];

        foreach ($checks as $pattern => [$model, $restaurantColumn]) {
            if (! $request->is($pattern)) {
                continue;
            }

            $id = $this->lastPathSegment($request);
            if (! $id) {
                continue;
            }

            $record = $model::query()->find($id);
            if ($record && $this->isProtectedRestaurantId((int) $record->{$restaurantColumn})) {
                return true;
            }
        }

        return false;
    }

    private function targetsProtectedAdminRestaurant(Request $request): bool
    {
        if (! $request->is('api/admin/restaurants/*')) {
            return false;
        }

        $segments = $request->segments();
        $id = isset($segments[3]) ? (int) $segments[3] : 0;

        return $id > 0 && $this->isProtectedRestaurantId($id);
    }

    private function targetsProtectedMarketplaceCategory(Request $request): bool
    {
        if (! $request->is('api/admin/marketplace-categories/*') && ! $request->is('api/marketplace-categories/*')) {
            return false;
        }

        $id = $this->lastPathSegment($request);
        if (! $id) {
            return false;
        }

        $category = MarketplaceCategory::query()->find($id);
        if (! $category) {
            return false;
        }

        if (in_array((string) $category->slug, config('demo.protected_marketplace_category_slugs', []), true)) {
            return true;
        }

        return $category->restaurant_id !== null && $this->isProtectedRestaurantId((int) $category->restaurant_id);
    }

    private function lastPathSegment(Request $request): int
    {
        $segments = $request->segments();
        $last = end($segments);

        return is_numeric($last) ? (int) $last : 0;
    }

    private function isProtectedRestaurantId(int $restaurantId): bool
    {
        if ($restaurantId <= 0) {
            return false;
        }

        return Restaurant::query()
            ->whereKey($restaurantId)
            ->whereIn('slug', config('demo.protected_restaurant_slugs', []))
            ->exists();
    }

    private function protectedEmails(): array
    {
        return collect(config('demo.protected_user_emails', []))
            ->merge(config('demo.legacy_demo_user_emails', []))
            ->map(fn ($email) => strtolower((string) $email))
            ->values()
            ->all();
    }

    private function blocked(): Response
    {
        return response()->json([
            'success' => false,
            'message' => config('demo.message'),
        ], Response::HTTP_FORBIDDEN);
    }
}
