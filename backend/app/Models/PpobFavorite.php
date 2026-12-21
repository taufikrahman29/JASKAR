<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PpobFavorite extends Model
{
    protected $fillable = ['label', 'target_number', 'operator'];
}

