<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->string('tx_code', 80)->unique();
            $table->foreignId('order_id')->nullable()->constrained('orders')->nullOnDelete();
            $table->string('ref_type', 30)->default('order');
            $table->string('ref_code', 60)->index();
            $table->string('service_name', 160);
            $table->string('customer_name', 150);
            $table->string('customer_wa', 30)->default('');
            $table->unsignedBigInteger('service_fee')->default(0);
            $table->unsignedBigInteger('extra_fee')->default(0);
            $table->unsignedBigInteger('delivery_fee')->default(0);
            $table->unsignedBigInteger('discount')->default(0);
            $table->unsignedBigInteger('total_amount')->default(0);
            $table->string('method', 30)->default('CASH')->index(); // CASH, QRIS
            $table->string('status', 60)->default('Belum Memilih Pembayaran')->index();
            $table->longText('proof_url')->nullable();
            $table->unsignedBigInteger('paid_nominal')->default(0);
            $table->text('admin_note')->nullable();
            $table->string('cash_received_by', 150)->default('');
            $table->string('cash_received_at', 50)->default('');
            $table->string('verified_by', 150)->default('');
            $table->string('verified_at', 50)->default('');
            $table->softDeletes();
            $table->timestamps();
        });

        Schema::create('reviews', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->unique()->constrained('orders')->cascadeOnDelete();
            $table->string('ticket_code', 50)->unique();
            $table->string('customer_name', 150);
            $table->string('package_label', 180);
            $table->string('assigned_member_id', 64)->default('')->index();
            $table->string('assigned_member_name', 150)->default('');
            $table->unsignedTinyInteger('rating');
            $table->text('comment')->nullable();
            $table->text('feedback')->nullable();
            $table->longText('photo_url')->nullable();
            $table->string('status', 20)->default('approved')->index(); // pending, approved, hidden, rejected
            $table->text('admin_reply')->nullable();
            $table->boolean('followed_up')->default(false);
            $table->string('moderated_by', 150)->default('');
            $table->softDeletes();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reviews');
        Schema::dropIfExists('payments');
    }
};

