<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class PpobTransaction extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'tx_code', 'category', 'operator', 'target_number', 'product_id',
        'product_name', 'base_cost', 'sell_price', 'margin',
        'payment_method', 'status', 'customer_name', 'customer_wa', 'admin_note',
    ];
}

