<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Notification extends Model
{
    protected $fillable = ['user_id', 'title', 'body', 'target_tab', 'ticket_code', 'is_read'];

    protected function casts(): array
    {
        return ['is_read' => 'boolean'];
    }
}

