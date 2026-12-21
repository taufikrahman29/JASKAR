<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OrderDetail extends Model
{
    protected $fillable = ['order_id', 'detail_key', 'detail_value', 'quantity', 'unit_price', 'subtotal'];

    public function order()
    {
        return $this->belongsTo(Order::class);
    }
}

