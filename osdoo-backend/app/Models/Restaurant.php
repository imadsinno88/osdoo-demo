<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Restaurant extends Model
{
    protected $fillable = [
        'name',
        'slug',
        'email',
        'phone',
        'cover_image',
        'menu_template',
        'menu_primary_color',
        'menu_accent_color',
        'menu_style',
        'instagram',
        'facebook',
        'tiktok',
        'website',
        'google_maps_link',
        'is_active',
        'is_verified',
        'plan',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'is_verified' => 'boolean',
    ];

    public function settings(): HasOne
    {
        return $this->hasOne(Setting::class);
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function stories(): HasMany
    {
        return $this->hasMany(Story::class);
    }
}
