<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('drivers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->string('full_name', 150);
            $table->string('wa_number', 30)->index();
            $table->longText('avatar_url')->nullable();
            $table->string('vehicle_type', 50)->default('Motor');
            $table->string('vehicle_brand', 100)->default('');
            $table->string('plate_number', 30)->default('');
            $table->boolean('is_active')->default(true)->index();
            $table->boolean('is_online')->default(false)->index();
            $table->boolean('is_willing')->default(false)->index();
            $table->unsignedBigInteger('current_order_id')->nullable()->index();
            $table->timestamp('last_seen_at')->nullable();
            $table->timestamps();
        });

        Schema::create('driver_locations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('driver_id')->constrained('drivers')->cascadeOnDelete();
            $table->decimal('latitude', 10, 7);
            $table->decimal('longitude', 10, 7);
            $table->decimal('accuracy', 8, 2)->nullable();
            $table->timestamp('recorded_at')->useCurrent()->index();
            $table->timestamps();
        });

        Schema::create('driver_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained('orders')->cascadeOnDelete();
            $table->foreignId('driver_id')->constrained('drivers')->cascadeOnDelete();
            $table->foreignId('assigned_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('assignment_mode', 20)->default('nearest');
            $table->integer('distance_meters')->nullable();
            $table->unsignedBigInteger('estimated_fare')->default(0);
            $table->string('status', 30)->default('pending')->index();
            $table->text('rejection_reason')->nullable();
            $table->timestamp('offered_at')->useCurrent();
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('responded_at')->nullable();
            $table->timestamp('arrived_at')->nullable();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();
        });

        Schema::table('orders', function (Blueprint $table) {
            if (!Schema::hasColumn('orders', 'assigned_driver_id')) {
                $table->unsignedBigInteger('assigned_driver_id')->nullable()->after('admin_wa')->index();
            }
            if (!Schema::hasColumn('orders', 'driver_status')) {
                $table->string('driver_status', 60)->default('')->after('assigned_driver_id');
            }
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $cols = array_filter([
                Schema::hasColumn('orders', 'assigned_driver_id') ? 'assigned_driver_id' : null,
                Schema::hasColumn('orders', 'driver_status') ? 'driver_status' : null,
            ]);
            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });
        Schema::dropIfExists('driver_assignments');
        Schema::dropIfExists('driver_locations');
        Schema::dropIfExists('drivers');
    }
};
