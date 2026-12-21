<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Service extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'legacy_id', 'category_id', 'category_name', 'name', 'theme',
        'accent_color', 'base_price', 'duration', 'available', 'description',
        'facilities_json', 'terms_json', 'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'available' => 'boolean',
            'facilities_json' => 'array',
            'terms_json' => 'array',
        ];
    }

    public function category()
    {
        return $this->belongsTo(ServiceCategory::class, 'category_id');
    }

    public function packages()
    {
        return $this->hasMany(ServicePackage::class);
    }
}

