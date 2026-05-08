<?php

namespace App\Services;

use App\Models\Item;
use App\Models\MarketplaceCategory;
use App\Models\MarketplacePromotion;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class PromotionResolver
{
    public function resolvePricingForItems(Collection $items, int $restaurantId): Collection
    {
        $items = $items
            ->filter(fn ($item) => $item instanceof Item)
            ->values();

        if ($items->isEmpty()) {
            return collect();
        }

        $promotions = $this->activePromotionsForRestaurant($restaurantId);
        if ($promotions->isEmpty()) {
            return $items->mapWithKeys(fn (Item $item) => [
                (int) $item->id => $this->defaultPayload((float) ($item->price ?? 0)),
            ]);
        }

        $lineageByCategory = $this->buildLineageByCategory($items, $restaurantId);

        return $items->mapWithKeys(function (Item $item) use ($promotions, $lineageByCategory) {
            $originalPrice = round((float) ($item->price ?? 0), 2);

            if ($originalPrice <= 0) {
                return [(int) $item->id => $this->defaultPayload($originalPrice)];
            }

            $bestPromotion = null;
            $bestDiscount = 0.0;

            foreach ($promotions as $promotion) {
                if (!$this->matchesPromotion($item, $promotion, $lineageByCategory)) {
                    continue;
                }

                $discount = $this->discountAmount($originalPrice, $promotion);

                if ($discount > $bestDiscount) {
                    $bestDiscount = $discount;
                    $bestPromotion = $promotion;
                }
            }

            if (!$bestPromotion || $bestDiscount <= 0) {
                return [(int) $item->id => $this->defaultPayload($originalPrice)];
            }

            $discountValue = round(min($bestDiscount, $originalPrice), 2);
            $finalPrice = round(max(0, $originalPrice - $discountValue), 2);

            if ($finalPrice >= $originalPrice) {
                return [(int) $item->id => $this->defaultPayload($originalPrice)];
            }

            return [
                (int) $item->id => [
                    'original_price' => $originalPrice,
                    'discount_value' => $discountValue,
                    'final_price' => $finalPrice,
                    'discount_price' => $finalPrice,
                    'discount_label' => $this->buildLabel($bestPromotion),
                    'is_on_sale' => true,
                    'promotion_title' => $bestPromotion->title,
                ],
            ];
        });
    }

    private function activePromotionsForRestaurant(int $restaurantId): Collection
    {
        $now = Carbon::now();

        return MarketplacePromotion::query()
            ->where('restaurant_id', $restaurantId)
            ->where('is_active', true)
            ->where('starts_at', '<=', $now)
            ->where('ends_at', '>=', $now)
            ->orderBy('value', 'desc')
            ->orderBy('id')
            ->get();
    }

    private function buildLineageByCategory(Collection $items, int $restaurantId): array
    {
        $categoryIds = $items
            ->pluck('marketplace_category_id')
            ->filter(fn ($id) => is_numeric($id))
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->values();

        if ($categoryIds->isEmpty()) {
            return [];
        }

        $categories = MarketplaceCategory::query()
            ->select(['id', 'parent_id'])
            ->where(function ($query) use ($restaurantId) {
                $query->where('is_global', true)
                    ->orWhere('restaurant_id', $restaurantId);
            })
            ->get();

        $parentById = $categories
            ->mapWithKeys(fn (MarketplaceCategory $category) => [
                (int) $category->id => $category->parent_id ? (int) $category->parent_id : null,
            ])
            ->all();

        $lineage = [];

        foreach ($categoryIds as $categoryId) {
            $seen = [];
            $current = (int) $categoryId;

            while ($current && !in_array($current, $seen, true)) {
                $seen[] = $current;
                $current = $parentById[$current] ?? null;
            }

            $lineage[(int) $categoryId] = $seen;
        }

        return $lineage;
    }

    private function matchesPromotion(Item $item, MarketplacePromotion $promotion, array $lineageByCategory): bool
    {
        return match ($promotion->applies_to) {
            'all' => true,
            'item' => (int) $promotion->item_id === (int) $item->id,
            'brand' => $promotion->brand_id !== null
                && (int) $promotion->brand_id === (int) ($item->brand_id ?? 0),
            'category' => $this->matchesCategoryPromotion($item, $promotion, $lineageByCategory),
            default => false,
        };
    }

    private function matchesCategoryPromotion(Item $item, MarketplacePromotion $promotion, array $lineageByCategory): bool
    {
        $itemCategoryId = (int) ($item->marketplace_category_id ?? 0);
        $promotionCategoryId = (int) ($promotion->marketplace_category_id ?? 0);

        if ($itemCategoryId <= 0 || $promotionCategoryId <= 0) {
            return false;
        }

        $lineage = $lineageByCategory[$itemCategoryId] ?? [$itemCategoryId];

        return in_array($promotionCategoryId, $lineage, true);
    }

    private function discountAmount(float $originalPrice, MarketplacePromotion $promotion): float
    {
        $value = (float) ($promotion->value ?? 0);

        if ($value <= 0 || $originalPrice <= 0) {
            return 0.0;
        }

        if ($promotion->type === 'percentage') {
            return round($originalPrice * min($value, 100) / 100, 2);
        }

        return round(min($value, $originalPrice), 2);
    }

    private function buildLabel(MarketplacePromotion $promotion): string
    {
        $value = $this->trimNumber((float) ($promotion->value ?? 0));

        if ($promotion->type === 'percentage') {
            return $value . '% OFF';
        }

        return '-' . $value;
    }

    private function trimNumber(float $value): string
    {
        $formatted = number_format($value, 2, '.', '');
        $trimmed = rtrim(rtrim($formatted, '0'), '.');

        return $trimmed === '' ? '0' : $trimmed;
    }

    private function defaultPayload(float $originalPrice): array
    {
        $originalPrice = round(max(0, $originalPrice), 2);

        return [
            'original_price' => $originalPrice,
            'discount_value' => 0.0,
            'final_price' => $originalPrice,
            'discount_price' => null,
            'discount_label' => null,
            'is_on_sale' => false,
            'promotion_title' => null,
        ];
    }
}
