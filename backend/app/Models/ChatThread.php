<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ChatThread extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = ['id', 'sender', 'role', 'unread'];

    protected function casts(): array
    {
        return ['unread' => 'boolean'];
    }

    public function messages()
    {
        return $this->hasMany(ChatMessage::class, 'thread_id')->orderBy('id', 'asc');
    }
}

