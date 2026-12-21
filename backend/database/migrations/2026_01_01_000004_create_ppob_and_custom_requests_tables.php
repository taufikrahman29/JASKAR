<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ppob_transactions', function (Blueprint $table) {
            $table->id();
            $table->string('tx_code', 60)->unique();
            $table->string('category', 40)->index();
            $table->string('operator', 80);
            $table->string('target_number', 50)->index();
            $table->string('product_id', 60);
            $table->string('product_name', 160);
            $table->unsignedBigInteger('base_cost')->default(0);
            $table->unsignedBigInteger('sell_price')->default(0);
            $table->unsignedBigInteger('margin')->default(0);
            $table->string('payment_method', 50)->default('QRIS');
            $table->string('status', 60)->default('Menunggu Konfirmasi')->index();
            $table->string('customer_name', 150)->default('');
            $table->string('customer_wa', 30)->default('');
            $table->text('admin_note')->nullable();
            $table->softDeletes();
            $table->timestamps();
        });

        Schema::create('ppob_favorites', function (Blueprint $table) {
            $table->id();
            $table->string('label', 120);
            $table->string('target_number', 50);
            $table->string('operator', 80)->default('');
            $table->timestamps();
        });

        Schema::create('custom_requests', function (Blueprint $table) {
            $table->id();
            $table->string('request_code', 60)->unique();
            $table->string('customer_name', 150);
            $table->string('customer_wa', 30);
            $table->string('service_type', 150);
            $table->text('description');
            $table->text('address');
            $table->string('schedule_date', 30);
            $table->string('schedule_time', 30);
            $table->string('budget_estimate', 120)->default('');
            $table->longText('photo_url')->nullable();
            $table->string('status', 80)->default('Menunggu Konfirmasi Admin')->index();
            $table->unsignedBigInteger('quoted_price')->default(0);
            $table->unsignedBigInteger('extra_fee')->default(0);
            $table->boolean('customer_approved')->default(false);
            $table->string('assigned_member_id', 64)->default('');
            $table->string('assigned_member_name', 150)->default('');
            $table->string('assigned_member_phone', 30)->default('');
            $table->text('admin_note')->nullable();
            $table->json('history_json')->nullable();
            $table->softDeletes();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('custom_requests');
        Schema::dropIfExists('ppob_favorites');
        Schema::dropIfExists('ppob_transactions');
    }
};

