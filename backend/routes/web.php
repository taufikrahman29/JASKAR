<?php

use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;

Route::get('/', function () {
    return response()->json([
        'service' => 'JASA KARTA Backend API',
        'framework' => 'Laravel ' . app()->version(),
        'status' => 'running',
    ]);
});

Route::get('/uploads/{filename}', function (string $filename) {
    $safe = basename($filename);
    $path = 'uploads/' . $safe;
    if (!Storage::disk('public')->exists($path)) {
        abort(404);
    }
    return response()->file(Storage::disk('public')->path($path));
})->where('filename', '[A-Za-z0-9._-]+');
