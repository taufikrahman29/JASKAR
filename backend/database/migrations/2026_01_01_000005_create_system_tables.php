<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('title', 180);
            $table->text('body');
            $table->string('target_tab', 50)->default('pesanan');
            $table->string('ticket_code', 50)->default('')->index();
            $table->boolean('is_read')->default(false)->index();
            $table->timestamps();
        });

        Schema::create('chat_threads', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('sender', 150);
            $table->string('role', 120);
            $table->boolean('unread')->default(false);
            $table->timestamps();
        });

        Schema::create('chat_messages', function (Blueprint $table) {
            $table->id();
            $table->string('thread_id', 64)->index();
            $table->foreign('thread_id')->references('id')->on('chat_threads')->cascadeOnDelete();
            $table->string('sender_type', 20); // me, them
            $table->text('text');
            $table->string('time_label', 30);
            $table->timestamps();
        });

        Schema::create('application_settings', function (Blueprint $table) {
            $table->string('key', 100)->primary();
            $table->longText('value');
            $table->string('group', 50)->default('general')->index();
            $table->timestamps();
        });

        Schema::create('activity_logs', function (Blueprint $table) {
            $table->id();
            $table->string('actor_id', 64)->index();
            $table->string('actor_name', 150);
            $table->string('action', 80)->index();
            $table->string('target_ticket', 60)->default('')->index();
            $table->text('detail')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('activity_logs');
        Schema::dropIfExists('application_settings');
        Schema::dropIfExists('chat_messages');
        Schema::dropIfExists('chat_threads');
        Schema::dropIfExists('notifications');
    }
};

