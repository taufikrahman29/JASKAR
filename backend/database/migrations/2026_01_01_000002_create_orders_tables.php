<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->string('ticket_code', 50)->unique();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('service_fk_id')->nullable()->constrained('services')->nullOnDelete();
            $table->string('customer_name', 150);
            $table->string('customer_wa', 30)->index();
            $table->string('service_id', 64)->index();
            $table->string('service_name', 150);
            $table->string('category', 120)->index();
            $table->string('package_id', 64)->default('pkg-custom');
            $table->string('package_label', 180);
            $table->string('village', 120)->default('Kecamatan Cikancung');
            $table->text('address');
            $table->string('destination', 255)->default('');
            $table->decimal('pickup_lat', 10, 7)->nullable();
            $table->decimal('pickup_lng', 10, 7)->nullable();
            $table->string('pickup_map_url', 255)->default('');
            $table->json('service_details_json')->nullable();
            $table->string('schedule_date', 30)->index();
            $table->string('schedule_time', 30);
            $table->text('description');
            $table->text('notes')->nullable();
            $table->longText('photo_url')->nullable();
            $table->string('status', 60)->default('Menunggu Konfirmasi')->index();
            $table->string('admin_id', 64)->default('');
            $table->string('admin_name', 150)->default('');
            $table->string('admin_wa', 30)->default('');
            $table->string('assigned_member_id', 64)->default('')->index();
            $table->string('assigned_member_name', 150)->default('');
            $table->string('assigned_member_unit', 120)->default('');
            $table->string('assigned_member_phone', 30)->default('');
            $table->string('vehicle_number', 50)->default('');
            $table->text('trip_note')->nullable();
            $table->text('internal_notes')->nullable();
            $table->string('payment_method', 30)->default('CASH');
            $table->string('payment_status', 60)->default('Belum Memilih Pembayaran')->index();
            $table->unsignedBigInteger('quoted_price')->default(0);
            $table->softDeletes();
            $table->timestamps();
        });

        Schema::create('order_details', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained('orders')->cascadeOnDelete();
            $table->string('detail_key', 100);
            $table->text('detail_value')->nullable();
            $table->unsignedInteger('quantity')->default(1);
            $table->unsignedBigInteger('unit_price')->default(0);
            $table->unsignedBigInteger('subtotal')->default(0);
            $table->timestamps();
        });

        Schema::create('order_status_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained('orders')->cascadeOnDelete();
            $table->string('status', 60);
            $table->text('note')->nullable();
            $table->string('actor_name', 150);
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('order_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained('orders')->cascadeOnDelete();
            $table->foreignId('member_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('assigned_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('member_legacy_id', 64)->index();
            $table->string('status', 40)->default('assigned'); // assigned, active, completed, cancelled
            $table->text('note')->nullable();
            $table->timestamp('assigned_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();
        });

        Schema::create('willingness_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained('orders')->cascadeOnDelete();
            $table->foreignId('member_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('member_id', 64)->index(); // legacy user id e.g. mem-andi
            $table->string('response', 20)->default('pending'); // pending, willing, declined
            $table->text('note')->nullable();
            $table->string('requested_by', 150);
            $table->timestamps();
            $table->unique(['order_id', 'member_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('willingness_requests');
        Schema::dropIfExists('order_assignments');
        Schema::dropIfExists('order_status_histories');
        Schema::dropIfExists('order_details');
        Schema::dropIfExists('orders');
    }
};

