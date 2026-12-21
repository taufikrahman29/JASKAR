<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Payment extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'tx_code', 'order_id', 'ref_type', 'ref_code', 'service_name',
        'customer_name', 'customer_wa', 'service_fee', 'extra_fee',
        'delivery_fee', 'discount', 'total_amount', 'method', 'status',
        'proof_url', 'paid_nominal', 'admin_note', 'cash_received_by',
        'cash_received_at', 'verified_by', 'verified_at',
    ];

    public function order()
    {
        return $this->belongsTo(Order::class);
    }
}

