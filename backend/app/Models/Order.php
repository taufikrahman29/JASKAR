<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Order extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'ticket_code', 'user_id', 'service_fk_id', 'customer_name', 'customer_wa',
        'service_id', 'service_name', 'category', 'package_id', 'package_label',
        'village', 'address', 'destination', 'pickup_lat', 'pickup_lng', 'pickup_map_url',
        'latitude', 'longitude', 'accuracy', 'formatted_address', 'location_updated_at',
        'service_details_json', 'schedule_date', 'schedule_time', 'description',
        'notes', 'photo_url', 'status', 'admin_id', 'admin_name', 'admin_wa',
        'assigned_driver_id', 'driver_status',
        'assigned_member_id', 'assigned_member_name', 'assigned_member_unit', 'assigned_member_phone',
        'vehicle_number', 'trip_note', 'internal_notes', 'payment_method', 'payment_status', 'quoted_price',
    ];

    protected function casts(): array
    {
        return [
            'service_details_json' => 'array',
            'pickup_lat' => 'float',
            'pickup_lng' => 'float',
            'latitude' => 'float',
            'longitude' => 'float',
            'accuracy' => 'float',
            'location_updated_at' => 'datetime',
            'quoted_price' => 'integer',
        ];
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function service()
    {
        return $this->belongsTo(Service::class, 'service_fk_id');
    }

    public function details()
    {
        return $this->hasMany(OrderDetail::class);
    }

    public function histories()
    {
        return $this->hasMany(OrderStatusHistory::class)->orderBy('id', 'asc');
    }

    public function assignments()
    {
        return $this->hasMany(OrderAssignment::class);
    }

    public function assignedDriver()
    {
        return $this->belongsTo(Driver::class, 'assigned_driver_id');
    }

    public function driverAssignments()
    {
        return $this->hasMany(DriverAssignment::class)->orderByDesc('id');
    }

    public function willingnessRequests()
    {
        return $this->hasMany(WillingnessRequest::class);
    }

    public function review()
    {
        return $this->hasOne(Review::class);
    }

    public function payments()
    {
        return $this->hasMany(Payment::class, 'order_id');
    }
}

