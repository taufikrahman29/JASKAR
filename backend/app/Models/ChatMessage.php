<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ChatMessage extends Model
{
    protected $fillable = ['thread_id', 'sender_type', 'text', 'time_label'];

    public function thread()
    {
        return $this->belongsTo(ChatThread::class, 'thread_id');
    }
}

