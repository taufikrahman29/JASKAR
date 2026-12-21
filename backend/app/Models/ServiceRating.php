<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class ServiceRating extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'service_fk_id', 'service_id', 'service_name', 'category',
        'customer_name', 'rating', 'comment', 'status', 'source', 'created_by',
    ];
}

