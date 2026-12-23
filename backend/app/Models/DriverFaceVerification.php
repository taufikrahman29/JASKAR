<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DriverFaceVerification extends Model
{
    protected $fillable = [
        'driver_id',
        'session_id',
        'status',
        'liveness_score',
        'match_score',
        'liveness_challenges',
        'device_fingerprint',
        'ip_address',
        'verified_by_admin_id',
        'notes',
        'verified_at',
    ];

    protected function casts(): array
    {
        return [
            'liveness_score' => 'float',
            'match_score' => 'float',
            'liveness_challenges' => 'array',
            'verified_at' => 'datetime',
        ];
    }

    public function driver()
    {
        return $this->belongsTo(Driver::class);
    }
}
