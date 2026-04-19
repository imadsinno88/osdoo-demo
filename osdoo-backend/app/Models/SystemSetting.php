<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SystemSetting extends Model
{
    protected $fillable = [
        'app_name',
        'support_email',
        'currency',
        'timezone',
    ];

    public static function current(): self
    {
        return static::query()->firstOrCreate([], [
            'app_name' => 'Osdoo',
            'currency' => 'USD',
            'timezone' => 'UTC',
        ]);
    }
}
