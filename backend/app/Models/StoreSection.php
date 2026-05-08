<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class StoreSection extends Model
{
    protected $fillable = [
        'restaurant_id',
        'title',
        'subtitle',
        'type',
        'source_type',
        'marketplace_category_id',
        'is_active',
        'sort_order',
        'items_limit',
        'layout',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'sort_order' => 'integer',
        'items_limit' => 'integer',
    ];

    public const STORAGE_TYPES = ['featured', 'category', 'custom'];
    public const PUBLIC_TYPES = ['items', 'category', 'mixed'];
    public const SOURCE_TYPES = ['manual', 'category', 'auto'];
    public const LAYOUTS = ['horizontal', 'grid'];

    public function restaurant(): BelongsTo
    {
        return $this->belongsTo(Restaurant::class);
    }

    public function marketplaceCategory(): BelongsTo
    {
        return $this->belongsTo(MarketplaceCategory::class);
    }

    public function manualItems(): BelongsToMany
    {
        return $this->belongsToMany(Item::class, 'store_section_items', 'store_section_id', 'item_id')
            ->withPivot('sort_order')
            ->orderBy('store_section_items.sort_order')
            ->orderBy('store_section_items.id');
    }

    public static function toPublicType(?string $value): string
    {
        return match ($value) {
            'category' => 'category',
            'custom' => 'mixed',
            'items', 'mixed' => (string) $value,
            default => 'items',
        };
    }

    public static function toStorageType(?string $value): string
    {
        return match ($value) {
            'category' => 'category',
            'mixed', 'custom' => 'custom',
            'featured', 'items' => 'featured',
            default => 'featured',
        };
    }

    public static function inferSourceType(?string $type, ?string $sourceType = null): string
    {
        if (in_array($sourceType, self::SOURCE_TYPES, true)) {
            return $sourceType;
        }

        return match (self::toStorageType($type)) {
            'category' => 'category',
            'custom' => 'manual',
            default => 'auto',
        };
    }
}
