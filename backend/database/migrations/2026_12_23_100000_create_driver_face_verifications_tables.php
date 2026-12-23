<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('drivers', function (Blueprint $table) {
            if (!Schema::hasColumn('drivers', 'verification_status')) {
                $table->string('verification_status', 30)->default('pending')->after('last_seen_at');
            }
            if (!Schema::hasColumn('drivers', 'verification_session_id')) {
                $table->string('verification_session_id', 64)->nullable()->after('verification_status');
            }
            if (!Schema::hasColumn('drivers', 'verification_timestamp')) {
                $table->timestamp('verification_timestamp')->nullable()->after('verification_session_id');
            }
            if (!Schema::hasColumn('drivers', 'accepted_orders_count')) {
                $table->unsignedInteger('accepted_orders_count')->default(0)->after('verification_timestamp');
            }
            if (!Schema::hasColumn('drivers', 'verification_limit')) {
                $table->unsignedInteger('verification_limit')->default(3)->after('accepted_orders_count');
            }
            if (!Schema::hasColumn('drivers', 'remaining_orders')) {
                $table->unsignedInteger('remaining_orders')->default(0)->after('verification_limit');
            }
            if (!Schema::hasColumn('drivers', 'last_verification_at')) {
                $table->timestamp('last_verification_at')->nullable()->after('remaining_orders');
            }
            if (!Schema::hasColumn('drivers', 'next_verification_required')) {
                $table->boolean('next_verification_required')->default(true)->after('last_verification_at');
            }
            if (!Schema::hasColumn('drivers', 'last_device_fingerprint')) {
                $table->string('last_device_fingerprint', 128)->nullable()->after('next_verification_required');
            }
            if (!Schema::hasColumn('drivers', 'face_reference_hash')) {
                $table->text('face_reference_hash')->nullable()->after('last_device_fingerprint');
            }
            if (!Schema::hasColumn('drivers', 'biometric_consent')) {
                $table->boolean('biometric_consent')->default(false)->after('face_reference_hash');
            }
        });

        Schema::create('driver_face_verifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('driver_id')->constrained('drivers')->cascadeOnDelete();
            $table->string('session_id', 64)->unique();
            $table->string('status', 30)->default('verified')->index();
            $table->decimal('liveness_score', 5, 2)->default(0);
            $table->decimal('match_score', 5, 2)->default(0);
            $table->json('liveness_challenges')->nullable();
            $table->string('device_fingerprint', 128)->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->foreignId('verified_by_admin_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('notes')->nullable();
            $table->timestamp('verified_at')->useCurrent();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('driver_face_verifications');
        Schema::table('drivers', function (Blueprint $table) {
            $cols = array_filter([
                Schema::hasColumn('drivers', 'verification_status') ? 'verification_status' : null,
                Schema::hasColumn('drivers', 'verification_session_id') ? 'verification_session_id' : null,
                Schema::hasColumn('drivers', 'verification_timestamp') ? 'verification_timestamp' : null,
                Schema::hasColumn('drivers', 'accepted_orders_count') ? 'accepted_orders_count' : null,
                Schema::hasColumn('drivers', 'verification_limit') ? 'verification_limit' : null,
                Schema::hasColumn('drivers', 'remaining_orders') ? 'remaining_orders' : null,
                Schema::hasColumn('drivers', 'last_verification_at') ? 'last_verification_at' : null,
                Schema::hasColumn('drivers', 'next_verification_required') ? 'next_verification_required' : null,
                Schema::hasColumn('drivers', 'last_device_fingerprint') ? 'last_device_fingerprint' : null,
                Schema::hasColumn('drivers', 'face_reference_hash') ? 'face_reference_hash' : null,
                Schema::hasColumn('drivers', 'biometric_consent') ? 'biometric_consent' : null,
            ]);
            if (!empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};
