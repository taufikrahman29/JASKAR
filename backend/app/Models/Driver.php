<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Driver extends Model
{
    protected $fillable = [
        'user_id',
        'full_name',
        'wa_number',
        'avatar_url',
        'vehicle_type',
        'vehicle_brand',
        'plate_number',
        'is_active',
        'is_online',
        'is_willing',
        'current_order_id',
        'last_seen_at',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'is_online' => 'boolean',
            'is_willing' => 'boolean',
            'last_seen_at' => 'datetime',
        ];
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function locations()
    {
        return $this->hasMany(DriverLocation::class)->orderByDesc('id');
    }

    public function latestLocation()
    {
        return $this->hasOne(DriverLocation::class)->latestOfMany('id');
    }

    public function assignments()
    {
        return $this->hasMany(DriverAssignment::class)->orderByDesc('id');
    }

    public function currentOrder()
    {
        return $this->belongsTo(Order::class, 'current_order_id');
    }
}
