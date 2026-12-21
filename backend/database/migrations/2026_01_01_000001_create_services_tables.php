<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('service_categories', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 80)->unique();
            $table->string('name', 120);
            $table->string('description')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->softDeletes();
            $table->timestamps();
        });

        Schema::create('services', function (Blueprint $table) {
            $table->id();
            $table->string('legacy_id', 64)->unique(); // srv-pulsa, srv-kebersihan, etc.
            $table->foreignId('category_id')->constrained('service_categories')->restrictOnDelete();
            $table->string('category_name', 120)->index();
            $table->string('name', 150);
            $table->string('theme', 40)->default('ice');
            $table->string('accent_color', 20)->default('#0B63F6');
            $table->unsignedBigInteger('base_price')->nullable();
            $table->string('duration', 80)->default('');
            $table->boolean('available')->default(true)->index();
            $table->text('description')->nullable();
            $table->json('facilities_json')->nullable();
            $table->json('terms_json')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->softDeletes();
            $table->timestamps();
        });

        Schema::create('service_packages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_id')->constrained('services')->cascadeOnDelete();
            $table->string('legacy_id', 64)->unique();
            $table->string('name', 160);
            $table->string('eta', 80)->default('');
            $table->unsignedBigInteger('price')->nullable();
            $table->text('description')->nullable();
            $table->boolean('is_active')->default(true);
            $table->softDeletes();
            $table->timestamps();
        });

        Schema::create('service_ratings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_fk_id')->nullable()->constrained('services')->nullOnDelete();
            $table->string('service_id', 64)->index();
            $table->string('service_name', 150);
            $table->string('category', 120);
            $table->string('customer_name', 150);
            $table->unsignedTinyInteger('rating');
            $table->text('comment')->nullable();
            $table->string('status', 20)->default('approved')->index(); // approved, hidden
            $table->string('source', 30)->default('admin');
            $table->string('created_by', 150)->default('');
            $table->softDeletes();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('service_ratings');
        Schema::dropIfExists('service_packages');
        Schema::dropIfExists('services');
        Schema::dropIfExists('service_categories');
    }
};

