<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable, SoftDeletes;

    protected $fillable = [
        'legacy_id',
        'username',
        'name',
        'display_name',
        'email',
        'password',
        'role_id',
        'role',
        'phone',
        'wa_number',
        'unit',
        'specialty',
        'village',
        'address',
        'avatar_url',
        'status_avail',
        'available',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'available' => 'boolean',
        ];
    }

    public function roleRelation()
    {
        return $this->belongsTo(Role::class, 'role_id');
    }

    public function memberProfile()
    {
        return $this->hasOne(MemberProfile::class);
    }

    public function driverProfile()
    {
        return $this->hasOne(Driver::class);
    }

    public function orders()
    {
        return $this->hasMany(Order::class);
    }

    public function toFrontendArray(): array
    {
        return [
            'id' => $this->legacy_id ?: (string) $this->id,
            'db_id' => $this->id,
            'username' => $this->username,
            'role' => $this->role,
            'display_name' => $this->display_name,
            'phone' => $this->phone,
            'wa_number' => $this->wa_number,
            'unit' => $this->unit,
            'specialty' => $this->specialty,
            'village' => $this->village,
            'address' => $this->address ?? '',
            'avatar_url' => $this->avatar_url,
            'status_avail' => $this->status_avail ?: 'siap',
            'available' => (bool) $this->available,
        ];
    }
}
