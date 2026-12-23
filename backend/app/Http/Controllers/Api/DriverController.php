<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Driver;
use App\Models\DriverAssignment;
use App\Models\DriverFaceVerification;
use App\Models\DriverLocation;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use App\Models\Review;
use App\Support\JaskarHelper;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DriverController extends Controller
{
    private function resolveDriver(Request $request): Driver
    {
        $user = $request->user();
        $driver = Driver::where('user_id', $user->id)->first();
        if (!$driver) {
            abort(404, 'Profil JASKAR Driver tidak ditemukan.');
        }
        return $driver;
    }

    public function dashboard(Request $request)
    {
        JaskarHelper::expireStaleDriverAssignments();
        $driver = $this->resolveDriver($request);
        $driver->loadMissing(['user', 'latestLocation', 'currentOrder']);

        $pendingOffers = DriverAssignment::with('order')
            ->where('driver_id', $driver->id)
            ->where('status', 'pending')
            ->orderByDesc('id')
            ->get()
            ->map(function ($a) {
                $o = $a->order;
                $km = $a->distance_meters !== null ? round($a->distance_meters / 1000, 1) : null;
                $etaMins = $km !== null ? max(3, (int) ceil($km * 3 + 3)) : 10;
                return [
                    'assignmentId' => $a->id,
                    'orderId' => $a->order_id,
                    'ticketCode' => $o?->ticket_code ?? '',
                    'serviceName' => $o?->service_name ?? '',
                    'packageLabel' => $o?->package_label ?? '',
                    'customerName' => $o?->customer_name ?? '',
                    'customerWa' => $o?->customer_wa ?? '',
                    'pickupAddress' => $o?->formatted_address ?: ($o?->address ?? ''),
                    'pickupLat' => $o?->latitude ?? $o?->pickup_lat,
                    'pickupLng' => $o?->longitude ?? $o?->pickup_lng,
                    'destination' => $o?->destination ?? '',
                    'description' => $o?->description ?? '',
                    'notes' => $o?->notes ?? '',
                    'distanceMeters' => $a->distance_meters,
                    'distanceLabel' => JaskarHelper::formatDistanceLabel($a->distance_meters),
                    'estimatedMinutes' => $etaMins,
                    'estimatedFare' => (int) ($a->estimated_fare ?: ($o?->quoted_price ?? 0)),
                    'mode' => $a->assignment_mode,
                    'offeredAt' => $a->offered_at?->toIso8601String(),
                    'expiresAt' => $a->expires_at?->toIso8601String(),
                ];
            })->values();

        $activeOrder = null;
        if ($driver->current_order_id) {
            $ord = Order::find($driver->current_order_id);
            if ($ord && $ord->status !== 'Selesai' && $ord->status !== 'Dibatalkan') {
                $activeOrder = JaskarHelper::hydrateOrder($ord, false);
            } else {
                $driver->update(['current_order_id' => null]);
            }
        }

        $assignments = DriverAssignment::with('order')
            ->where('driver_id', $driver->id)
            ->orderByDesc('id')
            ->limit(40)
            ->get();

        $tripHistory = $assignments->map(fn ($a) => [
            'assignmentId' => $a->id,
            'ticketCode' => $a->order?->ticket_code ?? '',
            'serviceName' => $a->order?->service_name ?? '',
            'customerName' => $a->order?->customer_name ?? '',
            'pickupAddress' => $a->order?->formatted_address ?: ($a->order?->address ?? ''),
            'destination' => $a->order?->destination ?? '',
            'distanceLabel' => JaskarHelper::formatDistanceLabel($a->distance_meters),
            'estimatedFare' => (int) ($a->estimated_fare ?: ($a->order?->quoted_price ?? 0)),
            'status' => $a->status,
            'orderStatus' => $a->order?->status ?? '',
            'offeredAt' => $a->offered_at?->toIso8601String(),
            'completedAt' => $a->completed_at?->toIso8601String(),
        ])->values();

        $completedAll = DriverAssignment::where('driver_id', $driver->id)
            ->where('status', 'completed')
            ->get();

        $todayStart = now()->startOfDay();
        $weekStart = now()->startOfWeek();

        $earnings = [
            'today' => (int) $completedAll->filter(fn ($a) => $a->completed_at && $a->completed_at->gte($todayStart))->sum('estimated_fare'),
            'week' => (int) $completedAll->filter(fn ($a) => $a->completed_at && $a->completed_at->gte($weekStart))->sum('estimated_fare'),
            'total' => (int) $completedAll->sum('estimated_fare'),
            'completedCount' => $completedAll->count(),
        ];

        $completedOrderIds = $completedAll->pluck('order_id')->unique()->filter();
        $reviews = $completedOrderIds->isNotEmpty()
            ? Review::whereIn('order_id', $completedOrderIds)->orderByDesc('id')->get()->map(fn ($r) => [
                'id' => $r->id,
                'ticketCode' => $r->ticket_code,
                'customerName' => $r->customer_name,
                'rating' => $r->rating,
                'comment' => $r->comment ?? '',
                'createdAt' => $r->created_at?->toIso8601String(),
            ])->values()
            : collect();

        return response()->json([
            'driver' => JaskarHelper::hydrateDriver($driver),
            'pendingOffers' => $pendingOffers,
            'activeOrder' => $activeOrder,
            'tripHistory' => $tripHistory,
            'earnings' => $earnings,
            'reviews' => $reviews,
        ]);
    }

    public function updateStatus(Request $request)
    {
        $driver = $this->resolveDriver($request);
        if (!$driver->is_active) {
            return response()->json(['error' => 'Akun driver Anda sedang dinonaktifkan oleh Admin.'], 403);
        }

        if ($request->has('isOnline')) {
            $online = (bool) $request->input('isOnline');
            $driver->is_online = $online;
            if (!$online) {
                $driver->is_willing = false;
            }
        }
        if ($request->has('isWilling')) {
            $willing = (bool) $request->input('isWilling');
            if ($willing && !$driver->is_online) {
                return response()->json(['error' => 'Aktifkan status ONLINE terlebih dahulu sebelum bersedia menerima order.'], 422);
            }
            $driver->is_willing = $willing;
        }
        $driver->last_seen_at = now();
        $driver->save();

        return response()->json([
            'ok' => true,
            'driver' => JaskarHelper::hydrateDriver($driver),
        ]);
    }

    public function updateLocation(Request $request)
    {
        $driver = $this->resolveDriver($request);
        $lat = $request->input('latitude');
        $lng = $request->input('longitude');
        if ($lat === null || $lng === null || !is_numeric($lat) || !is_numeric($lng)) {
            return response()->json(['error' => 'Koordinat GPS driver tidak valid.'], 422);
        }
        $latVal = round((float) $lat, 7);
        $lngVal = round((float) $lng, 7);
        if ($latVal < -90 || $latVal > 90 || $lngVal < -180 || $lngVal > 180 || ($latVal == 0.0 && $lngVal == 0.0)) {
            return response()->json(['error' => 'Koordinat GPS driver di luar rentang valid.'], 422);
        }

        $acc = $request->input('accuracy');
        $accVal = ($acc !== null && is_numeric($acc)) ? round((float) $acc, 2) : null;

        $loc = DriverLocation::create([
            'driver_id' => $driver->id,
            'latitude' => $latVal,
            'longitude' => $lngVal,
            'accuracy' => $accVal,
            'recorded_at' => now(),
        ]);
        $driver->update(['last_seen_at' => now()]);

        return response()->json([
            'ok' => true,
            'location' => [
                'latitude' => $loc->latitude,
                'longitude' => $loc->longitude,
                'accuracy' => $loc->accuracy,
                'recordedAt' => $loc->recorded_at?->toIso8601String(),
            ],
        ]);
    }

    public function updateProfile(Request $request)
    {
        $driver = $this->resolveDriver($request);
        $user = $request->user();

        if ($request->filled('waNumber')) {
            $wa = JaskarHelper::normalizeIndonesianWa((string) $request->input('waNumber'));
            if (!JaskarHelper::isValidIndonesianWa($wa)) {
                return response()->json(['error' => 'Nomor WhatsApp tidak valid.'], 422);
            }
            $driver->wa_number = $wa;
            $user->wa_number = $wa;
            $user->phone = $wa;
        }
        if ($request->filled('fullName')) {
            $driver->full_name = trim((string) $request->input('fullName'));
            $user->display_name = $driver->full_name;
            $user->name = $driver->full_name;
        }
        if ($request->has('avatarUrl')) {
            $driver->avatar_url = (string) $request->input('avatarUrl', '');
            $user->avatar_url = $driver->avatar_url;
        }
        if ($request->filled('vehicleType')) {
            $driver->vehicle_type = trim((string) $request->input('vehicleType'));
        }
        if ($request->has('vehicleBrand')) {
            $driver->vehicle_brand = trim((string) $request->input('vehicleBrand', ''));
        }
        if ($request->has('plateNumber')) {
            $driver->plate_number = strtoupper(trim((string) $request->input('plateNumber', '')));
        }

        $driver->save();
        $user->save();

        return response()->json([
            'ok' => true,
            'driver' => JaskarHelper::hydrateDriver($driver),
            'user' => $user->toFrontendArray(),
        ]);
    }

    public function respondAssignment(Request $request, int $assignmentId)
    {
        $driver = $this->resolveDriver($request);
        $action = (string) $request->input('action', '');
        if (!in_array($action, ['accept', 'reject'], true)) {
            return response()->json(['error' => 'Aksi harus accept atau reject.'], 400);
        }
        $reason = trim((string) $request->input('reason', ''));

        $result = DB::transaction(function () use ($driver, $assignmentId, $action, $reason) {
            $lockedDriver = Driver::where('id', $driver->id)->lockForUpdate()->first();
            $asg = DriverAssignment::where('id', $assignmentId)
                ->where('driver_id', $lockedDriver->id)
                ->lockForUpdate()
                ->first();

            if (!$asg) {
                return ['error' => 'Penawaran tugas tidak ditemukan.', 'code' => 404];
            }
            if ($asg->status !== 'pending') {
                return ['error' => 'Penawaran tugas sudah tidak berlaku.', 'code' => 409];
            }
            if ($asg->expires_at && $asg->expires_at->isPast()) {
                $asg->update(['status' => 'expired', 'responded_at' => now()]);
                return ['error' => 'Waktu penawaran tugas sudah habis.', 'code' => 410];
            }

            $order = Order::where('id', $asg->order_id)->lockForUpdate()->first();
            if (!$order) {
                return ['error' => 'Pesanan tidak ditemukan.', 'code' => 404];
            }

            if ($action === 'reject') {
                $asg->update([
                    'status' => 'rejected',
                    'rejection_reason' => $reason,
                    'responded_at' => now(),
                ]);
                $order->update(['driver_status' => 'Ditolak Driver']);
                OrderStatusHistory::create([
                    'order_id' => $order->id,
                    'status' => $order->status,
                    'note' => "Driver {$lockedDriver->full_name} menolak tugas" . ($reason ? ": {$reason}" : '.'),
                    'actor_name' => $lockedDriver->full_name,
                    'created_at' => now(),
                ]);
                JaskarHelper::addNotification(
                    "Driver Menolak Tugas ({$order->ticket_code})",
                    "{$lockedDriver->full_name} menolak pesanan {$order->ticket_code}. Silakan tugaskan driver lain.",
                    'pesanan',
                    $order->ticket_code
                );
                return ['ok' => true, 'status' => 'rejected', 'order' => JaskarHelper::hydrateOrder($order)];
            }

            // ACCEPT: verify strict driver eligibility, 1:3 face verification quota & order lock
            if (
                $lockedDriver->next_verification_required ||
                $lockedDriver->verification_status !== 'verified' ||
                (int) $lockedDriver->remaining_orders <= 0
            ) {
                return [
                    'error' => 'Verifikasi wajah diperlukan sebelum menerima pesanan berikutnya.',
                    'codeName' => 'FACE_VERIFICATION_REQUIRED',
                    'code' => 403,
                ];
            }

            $hasGps = $lockedDriver->latestLocation()->exists();
            if (!$lockedDriver->is_active || !$lockedDriver->is_online || !$lockedDriver->is_willing || !$hasGps) {
                return ['error' => 'Syarat penerimaan tugas belum terpenuhi (akun aktif, online, bersedia, dan GPS aktif).', 'code' => 422];
            }
            if ($lockedDriver->current_order_id !== null) {
                return ['error' => 'Anda masih memiliki pesanan aktif yang belum selesai.', 'code' => 409];
            }
            if ($order->assigned_driver_id !== null && $order->assigned_driver_id !== $lockedDriver->id) {
                return ['error' => 'Pesanan sudah diterima oleh driver lain.', 'code' => 409];
            }

            $asg->update(['status' => 'accepted', 'responded_at' => now()]);
            // Cancel any other pending offers on the same order
            DriverAssignment::where('order_id', $order->id)
                ->where('id', '!=', $asg->id)
                ->where('status', 'pending')
                ->update(['status' => 'cancelled']);

            $limit = max(1, (int) ($lockedDriver->verification_limit ?: 3));
            $newCount = ((int) $lockedDriver->accepted_orders_count) + 1;
            $remaining = max(0, $limit - $newCount);
            $exhausted = $remaining === 0;

            $lockedDriver->update([
                'current_order_id' => $order->id,
                'accepted_orders_count' => $newCount,
                'remaining_orders' => $remaining,
                'next_verification_required' => $exhausted,
                'verification_status' => $exhausted ? 'expired' : 'verified',
            ]);
            $order->update([
                'assigned_driver_id' => $lockedDriver->id,
                'driver_status' => 'Driver Menuju Lokasi',
                'status' => 'Driver Menuju Lokasi',
                'assigned_member_name' => $lockedDriver->full_name,
                'assigned_member_phone' => $lockedDriver->wa_number,
                'assigned_member_unit' => trim("{$lockedDriver->vehicle_type} {$lockedDriver->vehicle_brand}"),
                'vehicle_number' => $lockedDriver->plate_number,
            ]);

            OrderStatusHistory::create([
                'order_id' => $order->id,
                'status' => 'Driver Menuju Lokasi',
                'note' => "Driver {$lockedDriver->full_name} ({$lockedDriver->plate_number}) menerima pesanan dan menuju lokasi penjemputan.",
                'actor_name' => $lockedDriver->full_name,
                'created_at' => now(),
            ]);
            JaskarHelper::addNotification(
                "Driver Menerima Tugas ({$order->ticket_code})",
                "{$lockedDriver->full_name} sedang menuju lokasi penjemputan pelanggan.",
                'pesanan',
                $order->ticket_code
            );

            return ['ok' => true, 'status' => 'accepted', 'order' => JaskarHelper::hydrateOrder($order)];
        });

        if (isset($result['error'])) {
            return response()->json([
                'error' => $result['error'],
                'code' => $result['codeName'] ?? null,
            ], $result['code']);
        }
        return response()->json($result);
    }

    public function faceVerify(Request $request)
    {
        $driver = $this->resolveDriver($request);
        if (!$driver->is_active) {
            return response()->json(['error' => 'Akun driver dinonaktifkan oleh Admin.'], 403);
        }

        $consent = (bool) $request->input('consentAccepted', false);
        if (!$consent) {
            return response()->json(['error' => 'Persetujuan verifikasi biometrik wajib dicentang.'], 422);
        }

        $livenessScore = (float) $request->input('livenessScore', 0);
        $matchScore = (float) $request->input('matchScore', 0);
        $challenges = $request->input('challenges', []);
        $frameSignature = trim((string) $request->input('frameSignature', ''));
        $deviceFp = substr(trim((string) ($request->input('deviceFingerprint') ?: $request->header('X-Device-Fingerprint', ''))), 0, 128);

        if (!is_array($challenges) || count($challenges) < 2 || $frameSignature === '') {
            return response()->json(['error' => 'Pemeriksaan liveness detection dan wajah belum lengkap.'], 422);
        }
        if ($livenessScore < 0.65 || $matchScore < 0.65) {
            DriverFaceVerification::create([
                'driver_id' => $driver->id,
                'session_id' => 'fv-fail-' . Str::random(12),
                'status' => 'failed',
                'liveness_score' => round($livenessScore, 2),
                'match_score' => round($matchScore, 2),
                'liveness_challenges' => $challenges,
                'device_fingerprint' => $deviceFp,
                'ip_address' => $request->ip(),
                'notes' => 'Skor liveness atau pencocokan wajah di bawah ambang batas.',
                'verified_at' => now(),
            ]);
            return response()->json(['error' => 'Verifikasi wajah gagal (liveness/pencocokan rendah). Silakan coba ulangi di tempat terang.'], 422);
        }

        $updatedDriver = DB::transaction(function () use ($driver, $livenessScore, $matchScore, $challenges, $frameSignature, $deviceFp, $request) {
            $locked = Driver::where('id', $driver->id)->lockForUpdate()->first();
            $sessionId = 'fv-' . Str::random(16);
            $encryptedHash = $locked->face_reference_hash ?: Crypt::encryptString(hash('sha256', $frameSignature));

            $locked->update([
                'verification_status' => 'verified',
                'verification_session_id' => $sessionId,
                'verification_timestamp' => now(),
                'last_verification_at' => now(),
                'accepted_orders_count' => 0,
                'verification_limit' => 3,
                'remaining_orders' => 3,
                'next_verification_required' => false,
                'last_device_fingerprint' => $deviceFp ?: $locked->last_device_fingerprint,
                'face_reference_hash' => $encryptedHash,
                'biometric_consent' => true,
            ]);

            DriverFaceVerification::create([
                'driver_id' => $locked->id,
                'session_id' => $sessionId,
                'status' => 'verified',
                'liveness_score' => round($livenessScore, 2),
                'match_score' => round($matchScore, 2),
                'liveness_challenges' => $challenges,
                'device_fingerprint' => $deviceFp,
                'ip_address' => $request->ip(),
                'notes' => 'Verifikasi wajah 1:3 berhasil.',
                'verified_at' => now(),
            ]);

            return $locked;
        });

        return response()->json([
            'ok' => true,
            'message' => 'Verifikasi wajah berhasil! Kuota 3 pesanan aktif.',
            'driver' => JaskarHelper::hydrateDriver($updatedDriver),
        ]);
    }

    public function updateTripStatus(Request $request, int $orderId)
    {
        $driver = $this->resolveDriver($request);
        $nextStatus = (string) $request->input('status', '');
        $allowed = [
            'Driver Menuju Lokasi',
            'Tiba di Lokasi Penjemputan',
            'Dalam Perjalanan',
            'Selesai',
        ];
        if (!in_array($nextStatus, $allowed, true)) {
            return response()->json(['error' => 'Status perjalanan driver tidak valid.'], 400);
        }

        $result = DB::transaction(function () use ($driver, $orderId, $nextStatus) {
            $order = Order::where('id', $orderId)->lockForUpdate()->first();
            if (!$order || (int) $order->assigned_driver_id !== (int) $driver->id) {
                return ['error' => 'Pesanan tidak ditemukan atau bukan tanggung jawab Anda.', 'code' => 403];
            }

            $asg = DriverAssignment::where('order_id', $order->id)
                ->where('driver_id', $driver->id)
                ->whereIn('status', ['accepted', 'in_progress'])
                ->orderByDesc('id')
                ->first();

            $order->update([
                'status' => $nextStatus,
                'driver_status' => $nextStatus,
            ]);

            if ($asg) {
                $asgData = [];
                if ($nextStatus === 'Tiba di Lokasi Penjemputan') {
                    $asgData['arrived_at'] = now();
                    $asgData['status'] = 'in_progress';
                } elseif ($nextStatus === 'Dalam Perjalanan') {
                    $asgData['started_at'] = now();
                    $asgData['status'] = 'in_progress';
                } elseif ($nextStatus === 'Selesai') {
                    $asgData['completed_at'] = now();
                    $asgData['status'] = 'completed';
                    if ($asg->estimated_fare <= 0 && $order->quoted_price > 0) {
                        $asgData['estimated_fare'] = (int) $order->quoted_price;
                    }
                }
                if (!empty($asgData)) {
                    $asg->update($asgData);
                }
            }

            if ($nextStatus === 'Selesai') {
                Driver::where('id', $driver->id)->update(['current_order_id' => null]);
            }

            OrderStatusHistory::create([
                'order_id' => $order->id,
                'status' => $nextStatus,
                'note' => "Update driver {$driver->full_name}: {$nextStatus}.",
                'actor_name' => $driver->full_name,
                'created_at' => now(),
            ]);

            JaskarHelper::addNotification(
                "Update Perjalanan ({$order->ticket_code})",
                "{$driver->full_name}: {$nextStatus}.",
                'pesanan',
                $order->ticket_code
            );

            return ['ok' => true, 'order' => JaskarHelper::hydrateOrder($order)];
        });

        if (isset($result['error'])) {
            return response()->json([
                'error' => $result['error'],
                'code' => $result['codeName'] ?? null,
            ], $result['code']);
        }
        return response()->json($result);
    }

    public function faceVerify(Request $request)
    {
        $driver = $this->resolveDriver($request);
        if (!$driver->is_active) {
            return response()->json(['error' => 'Akun driver dinonaktifkan oleh Admin.'], 403);
        }

        $consent = (bool) $request->input('consentAccepted', false);
        if (!$consent) {
            return response()->json(['error' => 'Persetujuan verifikasi biometrik wajib dicentang.'], 422);
        }

        $livenessScore = (float) $request->input('livenessScore', 0);
        $matchScore = (float) $request->input('matchScore', 0);
        $challenges = $request->input('challenges', []);
        $frameSignature = trim((string) $request->input('frameSignature', ''));
        $deviceFp = substr(trim((string) ($request->input('deviceFingerprint') ?: $request->header('X-Device-Fingerprint', ''))), 0, 128);

        if (!is_array($challenges) || count($challenges) < 2 || $frameSignature === '') {
            return response()->json(['error' => 'Pemeriksaan liveness detection dan wajah belum lengkap.'], 422);
        }
        if ($livenessScore < 0.65 || $matchScore < 0.65) {
            DriverFaceVerification::create([
                'driver_id' => $driver->id,
                'session_id' => 'fv-fail-' . Str::random(12),
                'status' => 'failed',
                'liveness_score' => round($livenessScore, 2),
                'match_score' => round($matchScore, 2),
                'liveness_challenges' => $challenges,
                'device_fingerprint' => $deviceFp,
                'ip_address' => $request->ip(),
                'notes' => 'Skor liveness atau pencocokan wajah di bawah ambang batas.',
                'verified_at' => now(),
            ]);
            return response()->json(['error' => 'Verifikasi wajah gagal (liveness/pencocokan rendah). Silakan coba ulangi di tempat terang.'], 422);
        }

        $updatedDriver = DB::transaction(function () use ($driver, $livenessScore, $matchScore, $challenges, $frameSignature, $deviceFp, $request) {
            $locked = Driver::where('id', $driver->id)->lockForUpdate()->first();
            $sessionId = 'fv-' . Str::random(16);
            $encryptedHash = $locked->face_reference_hash ?: Crypt::encryptString(hash('sha256', $frameSignature));

            $locked->update([
                'verification_status' => 'verified',
                'verification_session_id' => $sessionId,
                'verification_timestamp' => now(),
                'last_verification_at' => now(),
                'accepted_orders_count' => 0,
                'verification_limit' => 3,
                'remaining_orders' => 3,
                'next_verification_required' => false,
                'last_device_fingerprint' => $deviceFp ?: $locked->last_device_fingerprint,
                'face_reference_hash' => $encryptedHash,
                'biometric_consent' => true,
            ]);

            DriverFaceVerification::create([
                'driver_id' => $locked->id,
                'session_id' => $sessionId,
                'status' => 'verified',
                'liveness_score' => round($livenessScore, 2),
                'match_score' => round($matchScore, 2),
                'liveness_challenges' => $challenges,
                'device_fingerprint' => $deviceFp,
                'ip_address' => $request->ip(),
                'notes' => 'Verifikasi wajah 1:3 berhasil.',
                'verified_at' => now(),
            ]);

            return $locked;
        });

        return response()->json([
            'ok' => true,
            'message' => 'Verifikasi wajah berhasil! Kuota 3 pesanan aktif.',
            'driver' => JaskarHelper::hydrateDriver($updatedDriver),
        ]);
    }
}

