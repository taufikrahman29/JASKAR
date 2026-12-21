<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WillingnessRequest extends Model
{
    protected $fillable = [
        'order_id', 'member_user_id', 'member_id', 'response', 'note', 'requested_by',
    ];

    public function order()
    {
        return $this->belongsTo(Order::class);
    }

    public function memberUser()
    {
        return $this->belongsTo(User::class, 'member_user_id');
    }
}

