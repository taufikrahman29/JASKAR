<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OrderAssignment extends Model
{
    protected $fillable = [
        'order_id', 'member_user_id', 'assigned_by_user_id',
        'member_legacy_id', 'status', 'note', 'assigned_at', 'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'assigned_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    public function order()
    {
        return $this->belongsTo(Order::class);
    }

    public function member()
    {
        return $this->belongsTo(User::class, 'member_user_id');
    }
}

