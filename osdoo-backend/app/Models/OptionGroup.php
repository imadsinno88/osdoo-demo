<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OptionGroup extends Model
{
    protected $fillable = [
        'restaurant_id',
        'name',
        'is_required',
        'min_select',
        'max_select',
    ];

    protected $casts = [
        'is_required' => 'boolean',
        'min_select' => 'integer',
        'max_select' => 'integer',
    ];

    public function options()
    {
        return $this->hasMany(Option::class, 'group_id');
    }

    public function items()
    {
        return $this->belongsToMany(
            Item::class,
            'item_option_groups',
            'group_id',
            'item_id'
        );
    }
}