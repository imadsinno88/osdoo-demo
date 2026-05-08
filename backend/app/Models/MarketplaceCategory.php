<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class MarketplaceCategory extends Model
{
    protected $fillable = [
        'restaurant_id',
        'is_global',
        'parent_id',
        'name',
        'slug',
        'image_path',
        'is_active',
        'sort_order',
    ];

    protected $casts = [
        'is_global' => 'boolean',
        'is_active' => 'boolean',
        'sort_order' => 'integer',
    ];

    public function restaurant(): BelongsTo
    {
        return $this->belongsTo(Restaurant::class);
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id')
            ->orderBy('sort_order')
            ->orderBy('name');
    }

    public function childrenRecursive(): HasMany
    {
        return $this->children()
            ->withCount('items')
            ->with('childrenRecursive');
    }

    public function items(): HasMany
    {
        return $this->hasMany(Item::class, 'marketplace_category_id');
    }

    public function imageOverrides(): HasMany
    {
        return $this->hasMany(MarketplaceCategoryOverride::class, 'category_id');
    }

    public function imageOverride(): HasOne
    {
        return $this->hasOne(MarketplaceCategoryOverride::class, 'category_id');
    }
}
