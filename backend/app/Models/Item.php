<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Item extends Model
{
    /**
     * Allowed values for the item_kind column.
     *
     * food   — a prepared / restaurant menu item.
     * retail — a packaged grocery or store product.
     */
    public const KIND_FOOD   = 'food';
    public const KIND_RETAIL = 'retail';
    public const KINDS       = [self::KIND_FOOD, self::KIND_RETAIL];

    protected $fillable = [
        'restaurant_id',
        'category_id',
        'brand_id',
        'marketplace_category_id',
        'item_kind',
        'name',
        'barcode',
        'description',
        'price',
        'image',
        'is_available',
        'orders_count',
        'views_count',
        'last_ordered_at',
    ];

    protected $casts = [
        'is_available' => 'boolean',
        'price' => 'decimal:2',
        'orders_count' => 'integer',
        'views_count' => 'integer',
        'last_ordered_at' => 'datetime',
    ];

    public function category()
    {
        return $this->belongsTo(Category::class);
    }

    public function brand(): BelongsTo
    {
        return $this->belongsTo(Brand::class);
    }

    public function marketplaceCategory(): BelongsTo
    {
        return $this->belongsTo(MarketplaceCategory::class, 'marketplace_category_id');
    }

    public function optionGroups()
    {
        return $this->belongsToMany(
            OptionGroup::class,
            'item_option_groups',
            'item_id',
            'group_id'
        );
    }
}
