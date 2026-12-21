<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class MemberProfile extends Model
{
    protected $fillable = [
        'user_id', 'unit', 'specialty', 'village',
        'status_avail', 'available', 'rating_avg', 'completed_orders_count', 'bio',
    ];

    protected function casts(): array
    {
        return [
            'available' => 'boolean',
            'rating_avg' => 'float',
        ];
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}

