<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DriverAssignment extends Model
{
    protected $fillable = [
        'order_id',
        'driver_id',
        'assigned_by_user_id',
        'assignment_mode',
        'distance_meters',
        'estimated_fare',
        'status',
        'rejection_reason',
        'offered_at',
        'expires_at',
        'responded_at',
        'arrived_at',
        'started_at',
        'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'distance_meters' => 'integer',
            'estimated_fare' => 'integer',
            'offered_at' => 'datetime',
            'expires_at' => 'datetime',
            'responded_at' => 'datetime',
            'arrived_at' => 'datetime',
            'started_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    public function order()
    {
        return $this->belongsTo(Order::class);
    }

    public function driver()
    {
        return $this->belongsTo(Driver::class);
    }

    public function assignedBy()
    {
        return $this->belongsTo(User::class, 'assigned_by_user_id');
    }
}
