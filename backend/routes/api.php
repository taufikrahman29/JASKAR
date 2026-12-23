<?php

use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AdminDriverController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DriverController;
use App\Http\Controllers\Api\InboxController;
use App\Http\Controllers\Api\MemberController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\PpobAndCustomController;
use App\Http\Controllers\Api\PublicController;
use Illuminate\Support\Facades\Route;

// Health & Public Data
Route::get('/health', [PublicController::class, 'health']);
Route::get('/stats', [PublicController::class, 'stats']);
Route::get('/admins', [PublicController::class, 'admins']);
Route::get('/services', [PublicController::class, 'services']);
Route::get('/services/{id}', [PublicController::class, 'showService']);
Route::get('/reviews/public', [PublicController::class, 'publicReviews']);
Route::get('/bot/config', [PublicController::class, 'botConfig']);
Route::post('/bot/chat', [PublicController::class, 'botChat'])->middleware('throttle:60,1');
Route::get('/payment-config', [PublicController::class, 'paymentConfig']);
Route::get('/public-config', [PublicController::class, 'publicConfig']);
Route::post('/upload', [PublicController::class, 'upload'])->middleware('throttle:30,1');

// Authentication (Sanctum)
Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:20,1');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:20,1');
Route::post('/auth/register', [AuthController::class, 'register'])->middleware('throttle:15,1');
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:15,1');
Route::post('/auth/logout', [AuthController::class, 'logout']);
Route::post('/logout', [AuthController::class, 'logout']);
Route::get('/auth/me', [AuthController::class, 'me']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', [AuthController::class, 'me']);
    Route::patch('/user/profile', [AuthController::class, 'updateProfile']);
    Route::get('/user/orders', [AuthController::class, 'myOrders']);
});

// Orders & Tracking
Route::get('/orders', [OrderController::class, 'index']);
Route::get('/orders/track/{ticketCode}', [OrderController::class, 'track']);
Route::get('/orders/{ticketCode}/tracking', [OrderController::class, 'trackingStages']);
Route::get('/orders/{ticketCode}', [OrderController::class, 'track']);
Route::post('/orders', [OrderController::class, 'store'])->middleware('throttle:30,1');
Route::patch('/orders/{id}/cancel', [OrderController::class, 'cancel']);
Route::post('/orders/{id}/cancel', [OrderController::class, 'cancel']);

// Reviews
Route::post('/reviews', [OrderController::class, 'storeReview'])->middleware('throttle:20,1');
Route::post('/orders/{id}/review', [OrderController::class, 'storeReview'])->middleware('throttle:20,1');

// Notifications & Inbox Chat
Route::get('/notifications', [InboxController::class, 'notifications']);
Route::patch('/notifications/read-all', [InboxController::class, 'readAllNotifications']);
Route::patch('/notifications/{id}/read', [InboxController::class, 'readNotification']);
Route::get('/threads', [InboxController::class, 'threads']);
Route::patch('/threads/read-all', [InboxController::class, 'readAllThreads']);
Route::patch('/threads/{id}/read', [InboxController::class, 'readThread']);
Route::post('/threads/{id}/messages', [InboxController::class, 'sendMessage'])->middleware('throttle:40,1');

// JASKAR PULSA (PPOB) & Custom Requests & Payments
Route::get('/ppob/transactions', [PpobAndCustomController::class, 'ppobTransactions']);
Route::post('/ppob/transactions', [PpobAndCustomController::class, 'createPpobTransaction'])->middleware('throttle:30,1');
Route::get('/ppob/favorites', [PpobAndCustomController::class, 'ppobFavorites']);
Route::post('/ppob/favorites', [PpobAndCustomController::class, 'savePpobFavorite']);
Route::delete('/ppob/favorites/{id}', [PpobAndCustomController::class, 'deletePpobFavorite']);

Route::get('/custom-requests', [PpobAndCustomController::class, 'customRequests']);
Route::post('/custom-requests', [PpobAndCustomController::class, 'createCustomRequest'])->middleware('throttle:20,1');
Route::patch('/custom-requests/{id}/customer-approve', [PpobAndCustomController::class, 'customerApproveCustomRequest']);

Route::post('/payments', [PpobAndCustomController::class, 'submitPayment'])->middleware('throttle:30,1');

// Member Protected Routes
Route::middleware(['auth:sanctum', 'role:member'])->prefix('member')->group(function () {
    Route::get('/dashboard', [MemberController::class, 'dashboard']);
    Route::patch('/availability', [MemberController::class, 'toggleAvailability']);
    Route::post('/requests/{orderId}/respond', [MemberController::class, 'respondToRequest']);
    Route::patch('/payments/{id}/confirm-cash', [MemberController::class, 'confirmCash']);
});

// Driver Protected Routes (JASKAR DRIVER)
Route::middleware(['auth:sanctum', 'role:driver'])->prefix('driver')->group(function () {
    Route::get('/dashboard', [DriverController::class, 'dashboard']);
    Route::patch('/status', [DriverController::class, 'updateStatus']);
    Route::post('/location', [DriverController::class, 'updateLocation']);
    Route::patch('/profile', [DriverController::class, 'updateProfile']);
    Route::post('/assignments/{assignmentId}/respond', [DriverController::class, 'respondAssignment']);
    Route::post('/face-verify', [DriverController::class, 'faceVerify']);
    Route::patch('/orders/{orderId}/trip-status', [DriverController::class, 'updateTripStatus']);
});

// Admin Protected Routes
Route::middleware(['auth:sanctum', 'role:admin'])->prefix('admin')->group(function () {
    Route::get('/dashboard', [AdminController::class, 'dashboard']);
    Route::get('/orders', [AdminController::class, 'orders']);
    Route::post('/orders/{id}/request-member', [AdminController::class, 'requestMember']);
    Route::post('/orders/{id}/assign', [AdminController::class, 'assignMember']);
    Route::put('/orders/{id}/assign', [AdminController::class, 'assignMember']);
    Route::patch('/orders/{id}/status', [AdminController::class, 'updateOrderStatus']);
    Route::put('/orders/{id}/status', [AdminController::class, 'updateOrderStatus']);

    Route::get('/users', [AdminController::class, 'listUsers']);
    Route::post('/members', [AdminController::class, 'createMember']);
    Route::patch('/members/{id}/status', [AdminController::class, 'updateMemberStatus']);

    Route::post('/services', [AdminController::class, 'storeService']);
    Route::put('/services/{id}', [AdminController::class, 'updateService']);
    Route::patch('/services/{id}', [AdminController::class, 'updateService']);
    Route::delete('/services/{id}', [AdminController::class, 'deleteService']);

    Route::patch('/reviews/{id}', [AdminController::class, 'moderateReview']);
    Route::post('/service-ratings', [AdminController::class, 'addServiceRating']);
    Route::patch('/service-ratings/{id}', [AdminController::class, 'updateServiceRating']);
    Route::delete('/service-ratings/{id}', [AdminController::class, 'deleteServiceRating']);

    Route::post('/bot', [AdminController::class, 'askBot']);
    Route::patch('/bot/config', [AdminController::class, 'updateBotConfig']);
    Route::patch('/duty-admin', [AdminController::class, 'setDutyAdmin']);

    Route::patch('/payment-config', [AdminController::class, 'updatePaymentConfig']);
    Route::patch('/whatsapp-config', [AdminController::class, 'updateWhatsappConfig']);
    Route::patch('/payments/{id}', [AdminController::class, 'verifyPayment']);

    // JASKAR DRIVER Management & Assignment
    Route::get('/drivers', [AdminDriverController::class, 'index']);
    Route::post('/drivers', [AdminDriverController::class, 'store']);
    Route::patch('/drivers/{id}', [AdminDriverController::class, 'update']);
    Route::post('/drivers/{id}/reset-verification', [AdminDriverController::class, 'resetVerification']);
    Route::post('/drivers/{id}/manual-verify', [AdminDriverController::class, 'manualVerify']);
    Route::get('/drivers/{id}/history', [AdminDriverController::class, 'history']);
    Route::get('/orders/{orderId}/driver-candidates', [AdminDriverController::class, 'candidates']);
    Route::post('/orders/{orderId}/assign-driver', [AdminDriverController::class, 'assignDriver']);
    Route::patch('/ppob/{id}', [AdminController::class, 'updatePpob']);
    Route::patch('/custom-requests/{id}', [AdminController::class, 'updateCustomRequest']);
    Route::post('/backup', [AdminController::class, 'backup']);
});

