<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StoreBanner extends Model
{
    public const PLACEMENT_HOMEPAGE_TOP = 'homepage_top';
    public const PLACEMENT_HOMEPAGE_BETWEEN = 'homepage_between_sections';
    public const PLACEMENT_CATEGORY_TOP = 'category_top';
    public const PLACEMENT_CATEGORY_BETWEEN = 'category_between_sections';
    public const PLACEMENT_SECTION_AFTER = 'section_after';

    public const PLACEMENTS = [
        self::PLACEMENT_HOMEPAGE_TOP,
        self::PLACEMENT_HOMEPAGE_BETWEEN,
        self::PLACEMENT_CATEGORY_TOP,
        self::PLACEMENT_CATEGORY_BETWEEN,
        self::PLACEMENT_SECTION_AFTER,
    ];

    protected $fillable = [
        'restaurant_id',
        'title',
        'image_path',
        'placement',
        'store_section_id',
        'link_type',
        'link_value',
        'is_active',
        'sort_order',
        'starts_at',
        'ends_at',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'sort_order' => 'integer',
        'starts_at' => 'datetime',
        'ends_at' => 'datetime',
    ];

    public function restaurant(): BelongsTo
    {
        return $this->belongsTo(Restaurant::class);
    }

    public function storeSection(): BelongsTo
    {
        return $this->belongsTo(StoreSection::class);
    }
}
