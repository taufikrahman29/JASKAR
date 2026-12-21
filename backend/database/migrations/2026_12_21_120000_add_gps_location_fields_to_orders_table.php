<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (!Schema::hasColumn('orders', 'latitude')) {
                $table->decimal('latitude', 10, 7)->nullable()->after('pickup_map_url');
            }
            if (!Schema::hasColumn('orders', 'longitude')) {
                $table->decimal('longitude', 10, 7)->nullable()->after('latitude');
            }
            if (!Schema::hasColumn('orders', 'accuracy')) {
                $table->decimal('accuracy', 8, 2)->nullable()->after('longitude');
            }
            if (!Schema::hasColumn('orders', 'formatted_address')) {
                $table->text('formatted_address')->nullable()->after('accuracy');
            }
            if (!Schema::hasColumn('orders', 'location_updated_at')) {
                $table->timestamp('location_updated_at')->nullable()->after('formatted_address');
            }
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $cols = array_filter([
                Schema::hasColumn('orders', 'latitude') ? 'latitude' : null,
                Schema::hasColumn('orders', 'longitude') ? 'longitude' : null,
                Schema::hasColumn('orders', 'accuracy') ? 'accuracy' : null,
                Schema::hasColumn('orders', 'formatted_address') ? 'formatted_address' : null,
                Schema::hasColumn('orders', 'location_updated_at') ? 'location_updated_at' : null,
            ]);
            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};
