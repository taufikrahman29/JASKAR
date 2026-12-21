<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Review extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'order_id', 'ticket_code', 'customer_name', 'package_label',
        'assigned_member_id', 'assigned_member_name', 'rating', 'comment',
        'feedback', 'photo_url', 'status', 'admin_reply', 'followed_up', 'moderated_by',
    ];

    protected function casts(): array
    {
        return ['followed_up' => 'boolean'];
    }

    public function order()
    {
        return $this->belongsTo(Order::class);
    }
}

