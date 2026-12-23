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
        'verification_status',
        'verification_session_id',
        'verification_timestamp',
        'accepted_orders_count',
        'verification_limit',
        'remaining_orders',
        'last_verification_at',
        'next_verification_required',
        'last_device_fingerprint',
        'face_reference_hash',
        'biometric_consent',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'is_online' => 'boolean',
            'is_willing' => 'boolean',
            'last_seen_at' => 'datetime',
            'verification_timestamp' => 'datetime',
            'last_verification_at' => 'datetime',
            'accepted_orders_count' => 'integer',
            'verification_limit' => 'integer',
            'remaining_orders' => 'integer',
            'next_verification_required' => 'boolean',
            'biometric_consent' => 'boolean',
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

    public function faceVerifications()
    {
        return $this->hasMany(DriverFaceVerification::class)->orderByDesc('id');
    }
}

