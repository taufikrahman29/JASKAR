<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class CustomRequest extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'request_code', 'customer_name', 'customer_wa', 'service_type',
        'description', 'address', 'schedule_date', 'schedule_time',
        'budget_estimate', 'photo_url', 'status', 'quoted_price', 'extra_fee',
        'customer_approved', 'assigned_member_id', 'assigned_member_name',
        'assigned_member_phone', 'admin_note', 'history_json',
    ];

    protected function casts(): array
    {
        return [
            'customer_approved' => 'boolean',
            'history_json' => 'array',
        ];
    }
}

