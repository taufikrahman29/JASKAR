<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ActivityLog extends Model
{
    public $timestamps = false;

    protected $fillable = ['actor_id', 'actor_name', 'action', 'target_ticket', 'detail', 'ip_address', 'created_at'];
}

